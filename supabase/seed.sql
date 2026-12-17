-- =====================================================================
-- Playli Submit – Startdaten: Playli als Kurator + offene Playlists
-- (IDs aus playli-engine/playlists.yaml, Stand 17.12.2026)
-- Nach dem ersten Login: siehe README „Admin werden“.
-- =====================================================================

insert into curators (name, slug, bio, website, is_playli, approved)
values ('Playli', 'playli',
        'Unabhängiges Playlist-Netzwerk aus Deutschland, Österreich und der Schweiz.',
        'https://playli.de', true, true)
on conflict (slug) do nothing;

with c as (select id from curators where slug = 'playli')
insert into playlists (curator_id, spotify_id, name, tags, allow_free, premium_cost, sort)
select c.id, v.spotify_id, v.name, v.tags, true, v.cost, v.sort
from c, (values
  ('6VBgmWLNdY3pmwuqp0q969', 'Fiebertraum',                                   array['deutschrap','cloud rap','emo rap','newcomer','melancholisch','nachts'], 1, 10),
  ('3y4bexYwKkrJ9oETsBpsqK', 'Deutschrap Rohdiamant',                         array['deutschrap','newcomer','street rap','underground'], 1, 20),
  ('0sziwu9FLhlX18YA4CaGKd', 'Boom Bap Banger',                               array['boom bap','deutschrap','hip-hop','oldschool','conscious'], 1, 30),
  ('39mlvsBdhe3RxemofvS0P4', 'AUSSENSEITER & SPITZENREITER – Rave Rap, Ostalgie & Party Hits', array['rave rap','hardtekk','techno','deutschrap','party','energie'], 1, 40),
  ('3ZSaDCV5zY0kJeiTCgSfaG', 'Southside Sunsets – Late Night Trap / Opium Vibes', array['trap','rage','opium','cloud rap','nachts'], 1, 50),
  ('3eAL3hq62M9OpxE8Ty0zBb', 'Die größten Schlager Hits',                     array['schlager','discofox','pop','party','gute laune'], 1, 60),
  ('2U9dG3z2y7sPvUHrTnJHLx', 'Malle Hits – Musikpolizei Hat Heute Frei',      array['ballermann','malle','party','schlager','apres ski'], 1, 70),
  ('7juLcbh2tcvNcb7ZPlhjkm', 'Landliebe – Urban Country auf Deutsch',         array['country','deutschpop','singer-songwriter','gute laune'], 1, 80),
  ('4g5kZ6OTeqR8qjvj6slAtx', 'Beach House Summer',                            array['house','dance','sommer','gute laune'], 1, 90),
  ('3f0FwETy8BWUYUD9ed93Ot', 'Afro House Paradise',                           array['afro house','house','deep house','sommer'], 1, 100),
  ('6U0DI2wN06g0YCRV1QBh1X', 'Dreaming of... – LoFi',                         array['lofi','chill','instrumental','fokus'], 1, 110),
  ('4uN7mzQi2KRszbHtVRg1TG', 'Good Vibes LoFi',                               array['lofi','chill','gute laune','instrumental'], 1, 120),
  ('4MOsv3w8ftnKPs9qaXfR8d', 'Deep Focus LoFi 2 Study',                       array['lofi','fokus','lernen','instrumental','chill'], 1, 130),
  ('7jhcmLVhBTqOCJvvNpwUFM', 'Piano Hip-Hop – LoFi',                          array['lofi','piano','hip-hop','instrumental','chill'], 1, 140)
) as v(spotify_id, name, tags, cost, sort)
on conflict (spotify_id) do nothing;
