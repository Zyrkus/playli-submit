-- =====================================================================
-- Kuratoren-Marktplatz: Verdienst, Auszahlungen, Empfehlungen, Qualität
-- Kuratoren werden fürs Anhören + Feedback bezahlt (Annahme ODER Ablehnung),
-- nie für eine Platzierung.
-- =====================================================================

-- ---------- Einstellungen ---------------------------------------------
-- Fester Betrag pro Credit (nicht Prozent): bleibt in jedem Paket und bei jeder Zahlungsart profitabel.
alter table settings add column if not exists curator_cents_per_credit int not null default 45 check (curator_cents_per_credit between 0 and 500);
alter table settings add column if not exists top_curator_cents_per_credit int not null default 50 check (top_curator_cents_per_credit between 0 and 500);
alter table settings add column if not exists payout_min_cents int not null default 1000 check (payout_min_cents >= 0);
-- Empfehlungsprovision in % vom Netto-Kaufbetrag
alter table settings add column if not exists referral_pct int not null default 5 check (referral_pct between 0 and 30);
alter table settings add column if not exists referral_months int not null default 12 check (referral_months between 0 and 60);

-- ---------- Kuratoren: Auszahlungsdaten --------------------------------
alter table curators add column if not exists payout_method text check (payout_method in ('paypal', 'iban'));
alter table curators add column if not exists payout_paypal text;
alter table curators add column if not exists payout_iban text;
alter table curators add column if not exists payout_holder text;
alter table curators add column if not exists vat_id text;

-- ---------- Playlists: Freigabe für externe Kuratoren ------------------
alter table playlists add column if not exists approved boolean not null default true;

-- Nur Admins setzen die Freigabe; neue Listen externer Kuratoren starten ungeprüft.
create or replace function guard_playlist_approval() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if is_admin() or auth.uid() is null then return new; end if;  -- Admin oder Server (service_role)
  if tg_op = 'INSERT' then
    new.approved := coalesce((select is_playli from curators where id = new.curator_id), false);
  else
    new.approved := old.approved;
  end if;
  return new;
end $$;
drop trigger if exists playlists_guard_approval on playlists;
create trigger playlists_guard_approval before insert or update on playlists
  for each row execute function guard_playlist_approval();

-- ---------- Zielmarkt: Fokus DE/AT/CH, nur LoFi darf international sein --
alter table playlists add column if not exists market text not null default 'gsa';
alter table playlists drop constraint if exists playlists_market_check;
alter table playlists add constraint playlists_market_check check (
  market = 'gsa' or (market = 'lofi_intl' and 'lofi' = any (tags))
);
-- Playli-eigene LoFi-Listen sind international
update playlists p set market = 'lofi_intl'
  from curators c where c.id = p.curator_id and c.is_playli and 'lofi' = any (p.tags);

-- ---------- Profile: Empfehlung ---------------------------------------
alter table profiles add column if not exists referred_by uuid references curators (id) on delete set null;
alter table profiles add column if not exists referred_at timestamptz;

-- ---------- Einreichungen: Feedback-Bewertung durch den Artist ---------
alter table submissions add column if not exists artist_rating smallint check (artist_rating in (-1, 1));

-- ---------- Verdienst-Buchungen ----------------------------------------
create table if not exists curator_earnings (
  id uuid primary key default gen_random_uuid(),
  curator_id uuid not null references curators (id) on delete cascade,
  kind text not null check (kind in ('review', 'referral', 'payout', 'payout_return', 'adjust')),
  amount_cents int not null,
  submission_id uuid unique references submissions (id) on delete set null,
  payout_id uuid,
  ref text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists curator_earnings_idx on curator_earnings (curator_id, created_at desc);
create unique index if not exists curator_earnings_referral_ref on curator_earnings (ref) where kind = 'referral';

create table if not exists payout_requests (
  id uuid primary key default gen_random_uuid(),
  curator_id uuid not null references curators (id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'requested' check (status in ('requested', 'paid', 'rejected')),
  method text not null,
  details text not null,
  note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

alter table curator_earnings enable row level security;
alter table payout_requests enable row level security;

create or replace function owns_curator(p_curator uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from curators where id = p_curator and owner_id = auth.uid());
$$;

drop policy if exists earnings_read on curator_earnings;
create policy earnings_read on curator_earnings for select using (owns_curator(curator_id) or is_admin());
drop policy if exists payouts_read on payout_requests;
create policy payouts_read on payout_requests for select using (owns_curator(curator_id) or is_admin());

-- ---------- Qualitäts-Statistik je Kurator -----------------------------
create or replace view curator_stats with (security_invoker = false) as
select
  c.id as curator_id,
  count(s.id) filter (where s.tier = 'premium' and s.status <> 'pending')                       as premium_total,
  count(s.id) filter (where s.tier = 'premium' and s.status in ('accepted', 'declined'))       as premium_answered,
  count(s.id) filter (where s.status in ('accepted', 'declined'))                              as decided_total,
  count(s.id) filter (where s.status = 'accepted')                                             as accepted_total,
  round(avg(extract(epoch from (s.decided_at - s.created_at)) / 3600)
        filter (where s.status in ('accepted', 'declined')))::int                              as avg_response_hours,
  count(s.id) filter (where s.artist_rating = 1)                                               as rating_up,
  count(s.id) filter (where s.artist_rating = -1)                                              as rating_down
from curators c
left join playlists p on p.curator_id = c.id
left join submissions s on s.playlist_id = p.id
group by c.id;

-- Top-Kurator: ≥ 20 Premium-Reviews, ≥ 95 % rechtzeitig beantwortet, ≥ 90 % positive Feedback-Bewertungen
create or replace function is_top_curator(p_curator uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select premium_total >= 20
       and premium_answered::numeric / nullif(premium_total, 0) >= 0.95
       and (rating_up + rating_down = 0 or rating_up::numeric / (rating_up + rating_down) >= 0.9)
    from curator_stats where curator_id = p_curator
  ), false);
$$;

-- ---------- Verdienst bei jeder beantworteten Premium-Einreichung -------
create or replace function credit_curator_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cur curators%rowtype; v_cfg settings%rowtype; v_cents int;
begin
  if new.tier <> 'premium' or new.credits_spent <= 0 then return new; end if;
  if old.status <> 'pending' or new.status not in ('accepted', 'declined') then return new; end if;
  select c.* into v_cur from curators c join playlists p on p.curator_id = c.id where p.id = new.playlist_id;
  if not found or v_cur.is_playli then return new; end if;   -- Playli selbst verdient nichts an sich
  select * into v_cfg from settings limit 1;
  v_cents := case when is_top_curator(v_cur.id) then v_cfg.top_curator_cents_per_credit else v_cfg.curator_cents_per_credit end;
  insert into curator_earnings (curator_id, kind, amount_cents, submission_id, note)
  values (v_cur.id, 'review', new.credits_spent * v_cents, new.id, new.credits_spent || ' × ' || v_cents || ' ct')
  on conflict (submission_id) do nothing;
  return new;
end $$;
drop trigger if exists submissions_credit_curator on submissions;
create trigger submissions_credit_curator after update of status on submissions
  for each row execute function credit_curator_review();

-- ---------- Empfehlungsprovision (vom Stripe-Webhook aufgerufen, p_cents = Netto) ---------
create or replace function credit_referral(p_user uuid, p_cents int, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare v_prof profiles%rowtype; v_cfg settings%rowtype; v_cur curators%rowtype;
begin
  select * into v_prof from profiles where id = p_user;
  if v_prof.referred_by is null or p_cents <= 0 then return; end if;
  select * into v_cfg from settings limit 1;
  if v_prof.referred_at < now() - make_interval(months => v_cfg.referral_months) then return; end if;
  select * into v_cur from curators where id = v_prof.referred_by and approved and not is_playli;
  if not found or v_cur.owner_id = p_user then return; end if;
  insert into curator_earnings (curator_id, kind, amount_cents, ref, note)
  values (v_cur.id, 'referral', round(p_cents * v_cfg.referral_pct / 100.0), p_ref, v_cfg.referral_pct || ' %')
  on conflict (ref) where kind = 'referral' do nothing;
end $$;

-- Empfehlung beim ersten Login zuordnen (nur für frische Konten, nie sich selbst)
create or replace function attribute_referral(p_user uuid, p_slug text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_cur curators%rowtype;
begin
  select * into v_cur from curators where slug = p_slug and approved and not is_playli;
  if not found or v_cur.owner_id = p_user then return false; end if;
  update profiles set referred_by = v_cur.id, referred_at = now()
    where id = p_user and referred_by is null and created_at > now() - interval '1 day';
  return found;
end $$;

-- ---------- Auszahlungsdaten speichern ----------------------------------
create or replace function save_payout_details(p_method text, p_paypal text, p_iban text, p_holder text, p_vat text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_method not in ('paypal', 'iban') then raise exception 'payout_method'; end if;
  if p_method = 'paypal' and coalesce(p_paypal, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'payout_paypal'; end if;
  if p_method = 'iban' and (coalesce(p_iban, '') !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$' or length(coalesce(p_holder, '')) < 2) then
    raise exception 'payout_iban';
  end if;
  update curators set payout_method = p_method,
    payout_paypal = case when p_method = 'paypal' then p_paypal end,
    payout_iban = case when p_method = 'iban' then p_iban end,
    payout_holder = nullif(trim(p_holder), ''),
    vat_id = nullif(trim(p_vat), '')
  where owner_id = auth.uid() and approved;
  if not found then raise exception 'no_permission'; end if;
end $$;

-- ---------- Auszahlung anfordern (ganzes Guthaben) ----------------------
create or replace function request_payout() returns int
language plpgsql security definer set search_path = public as $$
declare v_cur curators%rowtype; v_bal int; v_min int; v_id uuid; v_details text;
begin
  select * into v_cur from curators where owner_id = auth.uid() and approved and not is_playli for update;
  if not found then raise exception 'no_permission'; end if;
  if v_cur.payout_method is null then raise exception 'payout_details'; end if;
  if exists (select 1 from payout_requests where curator_id = v_cur.id and status = 'requested') then
    raise exception 'payout_open';
  end if;
  select coalesce(sum(amount_cents), 0) into v_bal from curator_earnings where curator_id = v_cur.id;
  select payout_min_cents into v_min from settings limit 1;
  if v_bal < greatest(v_min, 1) then raise exception 'payout_min:%', v_min; end if;
  v_details := case v_cur.payout_method
    when 'paypal' then 'PayPal: ' || v_cur.payout_paypal
    else 'IBAN: ' || v_cur.payout_iban || ' (' || coalesce(v_cur.payout_holder, '') || ')' end
    || coalesce(' · USt-ID: ' || v_cur.vat_id, '');
  insert into payout_requests (curator_id, amount_cents, method, details)
    values (v_cur.id, v_bal, v_cur.payout_method, v_details) returning id into v_id;
  insert into curator_earnings (curator_id, kind, amount_cents, payout_id, note)
    values (v_cur.id, 'payout', -v_bal, v_id, 'Auszahlung angefordert');
  return v_bal;
end $$;

-- ---------- Admin: Auszahlung erledigen / ablehnen ----------------------
create or replace function admin_decide_payout(p_id uuid, p_paid boolean, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare v_req payout_requests%rowtype;
begin
  if not is_admin() then raise exception 'no_permission'; end if;
  select * into v_req from payout_requests where id = p_id and status = 'requested' for update;
  if not found then raise exception 'already_decided'; end if;
  update payout_requests set status = case when p_paid then 'paid' else 'rejected' end,
    decided_at = now(), note = nullif(trim(p_note), '') where id = p_id;
  if not p_paid then
    insert into curator_earnings (curator_id, kind, amount_cents, payout_id, note)
      values (v_req.curator_id, 'payout_return', v_req.amount_cents, p_id, coalesce(nullif(trim(p_note), ''), 'Auszahlung abgelehnt'));
  end if;
end $$;

create or replace function admin_approve_playlist(p_playlist uuid, p_approved boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'no_permission'; end if;
  update playlists set approved = p_approved where id = p_playlist;
end $$;

-- ---------- Artist bewertet das Feedback --------------------------------
create or replace function rate_feedback(p_submission uuid, p_rating smallint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_rating not in (-1, 1) then raise exception 'invalid_status'; end if;
  update submissions set artist_rating = p_rating
    where id = p_submission and artist_id = auth.uid() and status in ('accepted', 'declined');
  if not found then raise exception 'not_found'; end if;
end $$;

-- ---------- Einreichen nur bei freigegebenen Listen ---------------------
create or replace function playlist_open(p_playlist uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from playlists p join curators c on c.id = p.curator_id
                 where p.id = p_playlist and p.accepts_submissions and p.approved and c.approved);
$$;

-- ---------- Einreichen prüft Freigabe -----------------------------------
create or replace function submit_track(
  p_track_id uuid,
  p_playlist_ids uuid[],
  p_tier submission_tier,
  p_pitch text,
  p_tags text[],
  p_scores int[]
) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_cfg settings%rowtype;
  v_cost int := 0;
  v_count int := coalesce(array_length(p_playlist_ids, 1), 0);
  v_balance int;
  v_i int;
  v_pl playlists%rowtype;
begin
  if v_user is null then raise exception 'not_logged_in'; end if;
  if exists (select 1 from profiles where id = v_user and deletion_requested_at is not null) then
    raise exception 'account_deleting';
  end if;
  if v_count = 0 then raise exception 'no_playlist'; end if;
  if v_count > 20 then raise exception 'too_many'; end if;
  select * into v_cfg from settings limit 1;

  -- Kosten berechnen + Playlists prüfen
  for v_i in 1..v_count loop
    select * into v_pl from playlists where id = p_playlist_ids[v_i];
    if not found or not playlist_open(v_pl.id) then
      raise exception 'playlist_closed';
    end if;
    if p_tier = 'free' and not v_pl.allow_free then
      raise exception 'premium_only:%', v_pl.name;
    end if;
    if p_tier = 'premium' then v_cost := v_cost + v_pl.premium_cost; end if;
  end loop;

  if p_tier = 'free' and free_used_this_week(v_user) + v_count > v_cfg.free_per_week then
    raise exception 'free_limit:%', v_cfg.free_per_week;
  end if;

  if v_cost > 0 then
    update profiles set credits = credits - v_cost
      where id = v_user and credits >= v_cost
      returning credits into v_balance;
    if not found then raise exception 'no_credits'; end if;
    insert into credit_ledger (profile_id, delta, reason, ref)
      values (v_user, -v_cost, 'submission', p_track_id::text);
  end if;

  for v_i in 1..v_count loop
    select * into v_pl from playlists where id = p_playlist_ids[v_i];
    insert into submissions (artist_id, track_id, playlist_id, tier, credits_spent, pitch, tags, match_score, due_at)
    values (
      v_user, p_track_id, v_pl.id, p_tier,
      case when p_tier = 'premium' then v_pl.premium_cost else 0 end,
      nullif(trim(p_pitch), ''), coalesce(p_tags, '{}'),
      p_scores[v_i],
      case when p_tier = 'premium' then now() + make_interval(hours => v_cfg.premium_response_hours)
           else now() + interval '30 days' end
    );
  end loop;

  return v_cost;
exception when unique_violation then
  raise exception 'duplicate';
end $$;

-- Öffentlich nur freigegebene Listen; Besitzer und Admin sehen alles
drop policy if exists playlists_read on playlists;
create policy playlists_read on playlists for select using (
  (approved and exists (select 1 from curators c where c.id = curator_id and c.approved))
  or owns_playlist(id) or is_admin()
);

-- Eigene Auszahlungsdaten lesen (Spalten sind sonst gesperrt)
create or replace function my_payout_details()
returns table (payout_method text, payout_paypal text, payout_iban text, payout_holder text, vat_id text)
language sql stable security definer set search_path = public as $$
  select payout_method, payout_paypal, payout_iban, payout_holder, vat_id from curators where owner_id = auth.uid();
$$;
revoke execute on function my_payout_details() from public, anon;
grant execute on function my_payout_details() to authenticated;

-- ---------- Rechte ------------------------------------------------------
revoke execute on function credit_referral(uuid, int, text) from public, anon, authenticated;
grant execute on function credit_referral(uuid, int, text) to service_role;
revoke execute on function attribute_referral(uuid, text) from public, anon, authenticated;
grant execute on function attribute_referral(uuid, text) to service_role;
revoke execute on function save_payout_details(text, text, text, text, text) from public, anon;
grant execute on function save_payout_details(text, text, text, text, text) to authenticated;
revoke execute on function request_payout() from public, anon;
grant execute on function request_payout() to authenticated;
revoke execute on function admin_decide_payout(uuid, boolean, text) from public, anon;
grant execute on function admin_decide_payout(uuid, boolean, text) to authenticated;
revoke execute on function admin_approve_playlist(uuid, boolean) from public, anon;
grant execute on function admin_approve_playlist(uuid, boolean) to authenticated;
revoke execute on function rate_feedback(uuid, smallint) from public, anon;
grant execute on function rate_feedback(uuid, smallint) to authenticated;
grant select on curator_stats to anon, authenticated;

-- Auszahlungsdaten nie öffentlich: Spalten-Leserechte einschränken
revoke select on curators from anon, authenticated;
grant select (id, owner_id, name, slug, bio, website, is_playli, approved, created_at) on curators to anon, authenticated;
