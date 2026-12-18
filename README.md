# Playli Submit

Einreichplattform für das Playli-Playlist-Netzwerk (à la SubmitHub / DailyPlaylists / artist.tools),
gebaut mit **Next.js 16 + Supabase + Stripe**, gehostet auf **Vercel** (kostenloser Tarif reicht zum Start).

## Funktionen

| Bereich | Was es kann |
|---|---|
| **Artists** | Login per E-Mail-Link/Code · Spotify-Link einfügen → Track wird geladen · Genre/Mood-Tags wählen · Playlists nach Match-% sortiert, beste vorausgewählt · Free (3/Woche, Antwort ≤ 30 Tage) oder Premium (Credits, Antwort ≤ 48 h + Feedback) · Dashboard mit Status, Feedback, Annahmequote |
| **Analytics** | Täglicher Check: Steht der angenommene Track wirklich in der Playlist, auf welcher Position, seit wann · Follower-Verlauf jeder Playlist (Sparkline) · Reichweite aller Platzierungen |
| **Credits** | 3 Pakete über Stripe Checkout · Webhook schreibt gut (doppelt zugestellte Webhooks werden ignoriert) · Premium ohne Antwort in der Frist → Credits automatisch zurück · Verlauf |
| **Kuratoren** | Warteschlange (Premium zuerst, nach Fälligkeit) mit Spotify-Player · Annehmen/Ablehnen mit Feedback-Vorlagen · Premium-Absage braucht Mindest-Feedback · E-Mail an Artist · Playlists verwalten (Tags, offen/zu, Free erlaubt, Credit-Preis) · Erinnerung bei bald fälligen Einreichungen |
| **Marktplatz-ready** | Externe Kuratoren bewerben sich unter `/curator/apply`, Admin schaltet frei, danach eigene Playlists + Warteschlange |
| **Admin** | Nutzer, Einreichungen, Monatsumsatz · Kuratoren freischalten · Credits gutschreiben · Regeln (Free-Limit, Antwortzeit, Feedback-Länge) |
| **Sprachen** | Umschalter DE/EN im Header (Startsprache aus dem Browser, Wahl wird gespeichert) · E-Mails in der Sprache des Nutzers · weitere Sprache: Wörterbuch in `src/lib/i18n/dict.ts` ergänzen |
| **Recht** | Impressum, Datenschutz, AGB (keine bezahlte Platzierung), Widerrufs-Hinweis beim Kauf |

Die playli-engine bleibt getrennt: Angenommene Tracks fügst du wie gewohnt selbst hinzu, der tägliche Check erkennt sie dann automatisch.

---

## Online bringen (ca. 45 Minuten)

### 1. Supabase (Datenbank + Login)
1. Auf [supabase.com](https://supabase.com) ein neues Projekt anlegen, **Region: Frankfurt (eu-central-1)**.
2. **SQL Editor** → Inhalt von `supabase/migrations/0001_init.sql` einfügen → *Run*.
3. Danach `supabase/seed.sql` ausführen (legt Playli + 14 offene Playlists an).
4. **Authentication → URL Configuration**
   - Site URL: `https://submit.playli.de`
   - Redirect URLs: `https://submit.playli.de/**` und `http://localhost:3000/**`
5. **Authentication → Emails → Magic Link**: im Text zusätzlich `{{ .Token }}` einbauen, z. B.
   `Dein Code: {{ .Token }}` – so können Nutzer am Handy auch den Code eintippen.
6. **Authentication → Emails → SMTP Settings**: STRATO eintragen (Host `smtp.strato.de`, Port `465`, Benutzer `noreply@playli.de`, Passwort des Postfachs, Absendername „Playli“). Ohne eigenen SMTP verschickt Supabase nur an Team-Mitglieder.
7. **Settings → API Keys**: `Project URL`, `publishable key` und `secret key` notieren.

### 2. Stripe (Zahlungen)
1. Im Stripe-Dashboard API-Schlüssel kopieren (erst **Testmodus**, später Live).
2. **Entwickler → Webhooks → Endpunkt hinzufügen**
   - URL: `https://submit.playli.de/api/stripe/webhook`
   - Ereignisse: `checkout.session.completed`, `checkout.session.async_payment_succeeded`
   - Signatur-Secret (`whsec_…`) notieren.
3. Unter *Einstellungen → Zahlungsmethoden* PayPal, Klarna, SEPA usw. aktivieren – Checkout zeigt sie automatisch.

### 3. Vercel (Hosting)
1. [vercel.com](https://vercel.com) → *Add New Project* → GitHub-Repo `playli-submit` importieren.
2. **Environment Variables** aus `.env.example` eintragen (Supabase, Stripe, SMTP/STRATO, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET` = lange Zufallszeichenkette, optional Spotify).
3. *Deploy*. Der tägliche Cron (`vercel.json`, 05:17 UTC) läuft automatisch.

### 4. Domain bei STRATO
1. In Vercel: *Settings → Domains* → `submit.playli.de` hinzufügen.
2. Bei STRATO: *Domainverwaltung → playli.de → Subdomain `submit` anlegen → DNS → CNAME* auf `cname.vercel-dns.com`.
3. Nach wenigen Minuten ist das SSL-Zertifikat aktiv.

### 5. Admin werden
Einmal unter `/login` anmelden, dann im Supabase SQL Editor:
```sql
update profiles set role = 'admin' where email = 'DEINE@EMAIL.de';
update curators set owner_id = (select id from profiles where email = 'DEINE@EMAIL.de') where slug = 'playli';
```

### 6. Vor dem Livegang ergänzen
- `src/lib/config.ts` → `IMPRESSUM`: ZYRKUS-Daten sind eingetragen; optional Telefonnummer ergänzen.
- AGB/Datenschutz einmal juristisch prüfen lassen.
- Preise in `CREDIT_PACKS` anpassen, falls gewünscht.

---

## Spotify-API (wichtig)

Seit dem 8.12.2026 hat Spotify drei Stufen. **Personal** (früher Development Mode) ist nur für nicht-kommerzielle
Nutzung und max. 5 Nutzer. Für Playli Submit mit bezahlten Credits braucht ihr die **Business-Stufe**
(eingetragenes Unternehmen – ZYRKUS GmbH – plus KYB-Verifizierung): <https://developer.spotify.com/business/apply>.
Neue Bedingungen gelten ab 7.1.2027.

Bis dahin läuft die App ohne Spotify-Schlüssel mit dem öffentlichen oEmbed-Fallback:
- ✅ Track-Titel, Cover, Spotify-Player, Playlist-Name und -Cover
- ⚠️ Artist-Name fragt das Formular dann selbst ab
- ❌ Follower-Zahlen und Positions-Check (Analytics) brauchen die API

Sobald `SPOTIFY_CLIENT_ID` und `SPOTIFY_CLIENT_SECRET` gesetzt sind, wird alles automatisch genutzt.

---

## Lokal entwickeln
```bash
cp .env.example .env.local   # Werte eintragen
npm install
npm run dev                  # http://localhost:3000
```
Stripe-Webhooks lokal: `stripe listen --forward-to localhost:3000/api/stripe/webhook`
Cron manuell: `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/daily`

## Aufbau
```
supabase/migrations/0001_init.sql   Tabellen, Rechte (RLS), Credit-/Einreich-/Erstattungslogik
supabase/seed.sql                   Playli + Playlists
src/app/                            Seiten (submit, dashboard, credits, curator, admin, …)
src/app/api/stripe/webhook          Credit-Gutschrift
src/app/api/cron/daily              Ablauf/Erstattung, Snapshots, Platzierungs-Check, Erinnerungen
src/lib/spotify.ts                  API + oEmbed-Fallback
src/lib/match.ts                    Genre-/Mood-Matching
src/lib/i18n/dict.ts                Alle Texte auf Deutsch + Englisch
```
Alle Geld-/Credit-Vorgänge laufen in Postgres-Funktionen in einer Transaktion. Nutzer können Credits, Rollen und Einreichungen nicht direkt ändern.
