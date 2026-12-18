-- Testdaten vom 18.12.2026 entfernen (vor dem Start einmal im Supabase-SQL-Editor ausführen).
-- Betrifft nur: die beiden Test-Songs, ihre Einreichungen/Platzierungen
-- und den Sandbox-Credit-Verlauf des Admin-Kontos info@zyrkus.com.
begin;

-- Vorschau
select t.title, count(s.id) as einreichungen
from tracks t left join submissions s on s.track_id = t.id
where t.spotify_id in ('4sUTagdmyuyAxd7RvbygpQ', '1gYhY6lBUobvFCB5klYJkL')
group by t.title;

delete from submissions
where track_id in (select id from tracks where spotify_id in ('4sUTagdmyuyAxd7RvbygpQ', '1gYhY6lBUobvFCB5klYJkL'));

delete from tracks where spotify_id in ('4sUTagdmyuyAxd7RvbygpQ', '1gYhY6lBUobvFCB5klYJkL');

delete from credit_ledger where profile_id = (select id from profiles where email = 'info@zyrkus.com');
update profiles set credits = 0 where email = 'info@zyrkus.com';

select email, credits from profiles where email = 'info@zyrkus.com';
commit;
