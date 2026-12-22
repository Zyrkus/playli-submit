-- Track-Vergleich: Kennzahlen je Song aus offenen Quellen (Deezer, Last.fm, YouTube) und manuelle Angaben
-- (z. B. Streams aus Spotify for Artists). Spotify selbst gibt Streams/Hörer über die API nicht frei.
create table if not exists track_stats (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references tracks (id) on delete cascade,
  source text not null check (source in ('deezer', 'lastfm', 'youtube', 'manual')),
  artist_id uuid references profiles (id) on delete cascade, -- nur bei 'manual'
  metrics jsonb not null default '{}',
  taken_at timestamptz not null default now()
);
create index if not exists track_stats_idx on track_stats (track_id, source, taken_at desc);

alter table track_stats enable row level security;

-- Lesen: wer den Song eingereicht hat (offene Quellen) bzw. wer die manuelle Angabe gemacht hat
drop policy if exists track_stats_read on track_stats;
create policy track_stats_read on track_stats for select using (
  (source = 'manual' and artist_id = auth.uid())
  or (source <> 'manual' and exists (select 1 from submissions s where s.track_id = track_stats.track_id and s.artist_id = auth.uid()))
);

-- Manuelle Angaben darf der Artist selbst für eigene Songs eintragen; offene Quellen schreibt nur der Server
drop policy if exists track_stats_insert_manual on track_stats;
create policy track_stats_insert_manual on track_stats for insert with check (
  source = 'manual' and artist_id = auth.uid()
  and exists (select 1 from submissions s where s.track_id = track_stats.track_id and s.artist_id = auth.uid())
);
