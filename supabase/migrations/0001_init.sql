-- =====================================================================
-- Playli Submit – Datenbankschema (Supabase / Postgres)
-- Einmal komplett im Supabase SQL-Editor ausführen.
-- Modell: Start mit Playli als einzigem Kurator, aber marktplatzfähig
-- (weitere Kuratoren können sich bewerben und werden freigeschaltet).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Typen -----------------------------------------------------
do $$ begin
  create type user_role as enum ('artist', 'curator', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type submission_tier as enum ('free', 'premium');
exception when duplicate_object then null; end $$;

do $$ begin
  create type submission_status as enum ('pending', 'accepted', 'declined', 'expired');
exception when duplicate_object then null; end $$;

-- ---------- Einstellungen (eine Zeile) ---------------------------------
create table if not exists settings (
  id boolean primary key default true check (id),
  free_per_week int not null default 3,          -- kostenlose Einreichungen pro Artist und Woche
  premium_response_hours int not null default 48, -- garantierte Antwortzeit bei Premium
  min_feedback_chars int not null default 20     -- Mindestlänge Feedback bei Premium-Ablehnung
);
insert into settings (id) values (true) on conflict do nothing;

-- ---------- Profile ----------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  artist_name text,
  spotify_artist_url text,
  instagram text,
  role user_role not null default 'artist',
  credits int not null default 0 check (credits >= 0),
  created_at timestamptz not null default now()
);

-- Profil automatisch beim Registrieren anlegen
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, display_name)
  values (new.id, new.email, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Kuratoren (marktplatzfähig) --------------------------------
create table if not exists curators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references profiles (id) on delete set null,
  name text not null,
  slug text not null unique,
  bio text,
  website text,
  is_playli boolean not null default false,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Playlists --------------------------------------------------
create table if not exists playlists (
  id uuid primary key default gen_random_uuid(),
  curator_id uuid not null references curators (id) on delete cascade,
  spotify_id text not null unique,
  name text not null,
  description text,
  tags text[] not null default '{}',             -- Genres + Moods für das Matching
  image_url text,
  followers int,
  accepts_submissions boolean not null default true,
  allow_free boolean not null default true,
  premium_cost int not null default 1 check (premium_cost between 1 and 10),
  sort int not null default 100,
  created_at timestamptz not null default now()
);
create index if not exists playlists_tags_idx on playlists using gin (tags);

-- ---------- Tracks -----------------------------------------------------
create table if not exists tracks (
  id uuid primary key default gen_random_uuid(),
  spotify_id text not null unique,
  title text not null,
  artist_names text[] not null default '{}',
  artist_ids text[] not null default '{}',
  image_url text,
  release_date text,
  duration_ms int,
  explicit boolean,
  created_at timestamptz not null default now()
);

-- ---------- Einreichungen ----------------------------------------------
create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references profiles (id) on delete cascade,
  track_id uuid not null references tracks (id) on delete cascade,
  playlist_id uuid not null references playlists (id) on delete cascade,
  tier submission_tier not null,
  credits_spent int not null default 0,
  status submission_status not null default 'pending',
  pitch text check (char_length(pitch) <= 600),
  tags text[] not null default '{}',
  match_score int,
  feedback text check (char_length(feedback) <= 1500),
  due_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  unique (artist_id, track_id, playlist_id)
);
create index if not exists submissions_queue_idx on submissions (playlist_id, status, tier, due_at);
create index if not exists submissions_artist_idx on submissions (artist_id, created_at desc);

-- ---------- Credit-Buchungen -------------------------------------------
create table if not exists credit_ledger (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  delta int not null,
  reason text not null check (reason in ('purchase', 'submission', 'refund', 'admin')),
  ref text,
  stripe_session_id text unique,
  amount_cents int,
  created_at timestamptz not null default now()
);

-- ---------- Analytics --------------------------------------------------
create table if not exists playlist_snapshots (
  id bigint generated always as identity primary key,
  playlist_id uuid not null references playlists (id) on delete cascade,
  followers int,
  track_count int,
  taken_at timestamptz not null default now()
);
create index if not exists playlist_snapshots_idx on playlist_snapshots (playlist_id, taken_at desc);

-- Wo steht ein angenommener Track tatsächlich? (vom täglichen Cron geprüft)
create table if not exists placements (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references submissions (id) on delete cascade,
  playlist_id uuid not null references playlists (id) on delete cascade,
  track_id uuid not null references tracks (id) on delete cascade,
  position int,
  first_seen_at timestamptz,
  last_seen_at timestamptz,
  removed_at timestamptz,
  checked_at timestamptz
);

-- =====================================================================
-- Hilfsfunktionen
-- =====================================================================
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function owns_playlist(p_playlist uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from playlists p join curators c on c.id = p.curator_id
    where p.id = p_playlist and c.approved and (c.owner_id = auth.uid() or is_admin())
  );
$$;

-- Kostenlose Einreichungen der letzten 7 Tage
create or replace function free_used_this_week(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from submissions
  where artist_id = p_user and tier = 'free' and created_at > now() - interval '7 days';
$$;

-- ---------- Einreichen (atomar, mit Credit-Abbuchung) -------------------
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
  if v_user is null then raise exception 'Nicht angemeldet'; end if;
  if v_count = 0 then raise exception 'Keine Playlist gewählt'; end if;
  if v_count > 20 then raise exception 'Maximal 20 Playlists pro Einreichung'; end if;
  select * into v_cfg from settings limit 1;

  -- Kosten berechnen + Playlists prüfen
  for v_i in 1..v_count loop
    select * into v_pl from playlists where id = p_playlist_ids[v_i];
    if not found or not v_pl.accepts_submissions then
      raise exception 'Playlist nimmt keine Einreichungen an';
    end if;
    if p_tier = 'free' and not v_pl.allow_free then
      raise exception 'Playlist "%" nimmt nur Premium-Einreichungen an', v_pl.name;
    end if;
    if p_tier = 'premium' then v_cost := v_cost + v_pl.premium_cost; end if;
  end loop;

  if p_tier = 'free' and free_used_this_week(v_user) + v_count > v_cfg.free_per_week then
    raise exception 'Wochenlimit für kostenlose Einreichungen erreicht (% pro Woche)', v_cfg.free_per_week;
  end if;

  if v_cost > 0 then
    update profiles set credits = credits - v_cost
      where id = v_user and credits >= v_cost
      returning credits into v_balance;
    if not found then raise exception 'Nicht genug Credits'; end if;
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
  raise exception 'Dieser Track wurde bereits bei einer der Playlists eingereicht';
end $$;

-- ---------- Entscheiden (Kurator) --------------------------------------
create or replace function decide_submission(p_id uuid, p_status submission_status, p_feedback text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_sub submissions%rowtype;
  v_min int;
begin
  select * into v_sub from submissions where id = p_id for update;
  if not found then raise exception 'Einreichung nicht gefunden'; end if;
  if not owns_playlist(v_sub.playlist_id) then raise exception 'Keine Berechtigung'; end if;
  if v_sub.status <> 'pending' then raise exception 'Bereits entschieden'; end if;
  if p_status not in ('accepted', 'declined') then raise exception 'Ungültiger Status'; end if;

  select min_feedback_chars into v_min from settings limit 1;
  if v_sub.tier = 'premium' and p_status = 'declined'
     and char_length(coalesce(trim(p_feedback), '')) < v_min then
    raise exception 'Premium-Ablehnungen brauchen mindestens % Zeichen Feedback', v_min;
  end if;

  update submissions
     set status = p_status, feedback = nullif(trim(p_feedback), ''),
         decided_at = now(), decided_by = auth.uid()
   where id = p_id;

  if p_status = 'accepted' then
    insert into placements (submission_id, playlist_id, track_id)
    values (v_sub.id, v_sub.playlist_id, v_sub.track_id)
    on conflict (submission_id) do nothing;
  end if;
end $$;

-- ---------- Abgelaufene Premium-Einreichungen erstatten (Cron) ----------
create or replace function expire_and_refund() returns int
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select * from submissions where status = 'pending' and due_at < now() for update skip locked
  loop
    update submissions set status = 'expired', decided_at = now() where id = r.id;
    if r.credits_spent > 0 then
      update profiles set credits = credits + r.credits_spent where id = r.artist_id;
      insert into credit_ledger (profile_id, delta, reason, ref)
        values (r.artist_id, r.credits_spent, 'refund', r.id::text);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- Credits gutschreiben (nur Server / Stripe-Webhook) ----------
create or replace function add_credits(p_user uuid, p_amount int, p_session text, p_cents int)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into credit_ledger (profile_id, delta, reason, stripe_session_id, amount_cents)
  values (p_user, p_amount, 'purchase', p_session, p_cents);
  update profiles set credits = credits + p_amount where id = p_user;
  return true;
exception when unique_violation then
  return false; -- Webhook doppelt zugestellt → nichts tun
end $$;

-- ---------- Admin: Credits schenken -------------------------------------
create or replace function admin_grant_credits(p_user uuid, p_amount int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Keine Berechtigung'; end if;
  update profiles set credits = greatest(credits + p_amount, 0) where id = p_user;
  insert into credit_ledger (profile_id, delta, reason, ref) values (p_user, p_amount, 'admin', auth.uid()::text);
end $$;

-- ---------- Kurator-Bewerbung (Marktplatz) ------------------------------
create or replace function apply_as_curator(p_name text, p_bio text, p_website text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_slug text;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from curators where owner_id = auth.uid()) then
    raise exception 'Du hast bereits ein Kuratorenprofil';
  end if;
  v_slug := lower(regexp_replace(p_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 4);
  insert into curators (owner_id, name, slug, bio, website, approved)
  values (auth.uid(), p_name, v_slug, p_bio, p_website, false) returning id into v_id;
  return v_id;
end $$;

create or replace function admin_approve_curator(p_curator uuid, p_approved boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Keine Berechtigung'; end if;
  update curators set approved = p_approved where id = p_curator;
  update profiles set role = 'curator'
   where id = (select owner_id from curators where id = p_curator) and role = 'artist' and p_approved;
end $$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table settings enable row level security;
alter table profiles enable row level security;
alter table curators enable row level security;
alter table playlists enable row level security;
alter table tracks enable row level security;
alter table submissions enable row level security;
alter table credit_ledger enable row level security;
alter table playlist_snapshots enable row level security;
alter table placements enable row level security;

-- Einstellungen: alle lesen, Admin ändert
drop policy if exists settings_read on settings;
create policy settings_read on settings for select using (true);
drop policy if exists settings_admin on settings;
create policy settings_admin on settings for update using (is_admin());

-- Profile: eigenes Profil lesen/ändern; Kuratoren sehen Profile ihrer Einreicher
drop policy if exists profiles_self on profiles;
create policy profiles_self on profiles for select using (
  id = auth.uid() or is_admin()
  or exists (select 1 from submissions s where s.artist_id = profiles.id and owns_playlist(s.playlist_id))
);
drop policy if exists profiles_update_self on profiles;
create policy profiles_update_self on profiles for update using (id = auth.uid());
-- Nutzer dürfen nur harmlose Felder ändern (Credits/Rolle nie direkt)
revoke update on profiles from authenticated, anon;
grant update (display_name, artist_name, spotify_artist_url, instagram) on profiles to authenticated;

-- Kuratoren: freigeschaltete öffentlich, eigene immer
drop policy if exists curators_read on curators;
create policy curators_read on curators for select using (approved or owner_id = auth.uid() or is_admin());
drop policy if exists curators_update on curators;
create policy curators_update on curators for update using (owner_id = auth.uid() or is_admin());
revoke update on curators from authenticated, anon;
grant update (name, bio, website) on curators to authenticated;

-- Playlists: öffentlich lesbar (wenn Kurator freigeschaltet), Besitzer verwaltet
drop policy if exists playlists_read on playlists;
create policy playlists_read on playlists for select using (
  exists (select 1 from curators c where c.id = curator_id and (c.approved or c.owner_id = auth.uid()))
  or is_admin()
);
drop policy if exists playlists_insert on playlists;
create policy playlists_insert on playlists for insert with check (
  exists (select 1 from curators c where c.id = curator_id and c.approved and (c.owner_id = auth.uid() or is_admin()))
);
drop policy if exists playlists_update on playlists;
create policy playlists_update on playlists for update using (owns_playlist(id));
drop policy if exists playlists_delete on playlists;
create policy playlists_delete on playlists for delete using (owns_playlist(id));

-- Tracks: öffentlich lesbar; angelegt nur vom Server nach Spotify-Prüfung
drop policy if exists tracks_read on tracks;
create policy tracks_read on tracks for select using (true);

-- Einreichungen: Artist sieht eigene, Kurator sieht die seiner Playlists.
-- Anlegen/Entscheiden nur über die Funktionen oben.
drop policy if exists submissions_read on submissions;
create policy submissions_read on submissions for select using (
  artist_id = auth.uid() or owns_playlist(playlist_id)
);

drop policy if exists ledger_read on credit_ledger;
create policy ledger_read on credit_ledger for select using (profile_id = auth.uid() or is_admin());

drop policy if exists snapshots_read on playlist_snapshots;
create policy snapshots_read on playlist_snapshots for select using (true);

drop policy if exists placements_read on placements;
create policy placements_read on placements for select using (
  owns_playlist(playlist_id)
  or exists (select 1 from submissions s where s.id = submission_id and s.artist_id = auth.uid())
);

-- Funktionen freigeben
grant execute on function submit_track(uuid, uuid[], submission_tier, text, text[], int[]) to authenticated;
grant execute on function decide_submission(uuid, submission_status, text) to authenticated;
grant execute on function admin_grant_credits(uuid, int) to authenticated;
grant execute on function apply_as_curator(text, text, text) to authenticated;
grant execute on function admin_approve_curator(uuid, boolean) to authenticated;
revoke execute on function free_used_this_week(uuid) from public, anon, authenticated;
revoke execute on function add_credits(uuid, int, text, int) from public, anon, authenticated;
revoke execute on function expire_and_refund() from public, anon, authenticated;
grant execute on function add_credits(uuid, int, text, int) to service_role;
grant execute on function expire_and_refund() to service_role;
