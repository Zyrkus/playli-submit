-- Konto löschen mit 30 Tagen Wiederherstellungsfrist.
alter table profiles add column if not exists deletion_requested_at timestamptz;

-- Artist merkt sein Konto zur Löschung vor (Kuratoren/Admins nicht).
create or replace function request_account_deletion() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_role user_role;
begin
  if v_user is null then raise exception 'not_logged_in'; end if;
  select role into v_role from profiles where id = v_user;
  if v_role in ('admin', 'curator') or exists (select 1 from curators where owner_id = v_user) then
    raise exception 'delete_role';
  end if;
  update profiles set deletion_requested_at = coalesce(deletion_requested_at, now()) where id = v_user;
  return (select deletion_requested_at + interval '30 days' from profiles where id = v_user);
end $$;

-- Vormerkung aufheben.
create or replace function restore_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  update profiles set deletion_requested_at = null where id = auth.uid();
end $$;

revoke execute on function request_account_deletion() from public, anon;
revoke execute on function restore_account() from public, anon;
grant execute on function request_account_deletion() to authenticated;
grant execute on function restore_account() to authenticated;

-- Während der Frist keine neuen Einreichungen.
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
    if not found or not v_pl.accepts_submissions then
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
