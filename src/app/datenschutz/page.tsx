import type { Metadata } from "next";
import { GermanOnlyNote, Prose } from "@/components/Prose";
import { IMPRESSUM as I } from "@/lib/config";

export const metadata: Metadata = { title: "Datenschutz" };

export default function Datenschutz() {
  return (
    <Prose>
      <GermanOnlyNote />
      <h1>Datenschutzerklärung</h1>
      <h2>1. Verantwortlicher</h2>
      <p>{I.firma}, {I.strasse}, {I.ort}{I.email && <>, <a href={`mailto:${I.email}`}>{I.email}</a></>}</p>

      <h2>2. Welche Daten wir verarbeiten</h2>
      <ul>
        <li><strong>Konto:</strong> E-Mail-Adresse, Spracheinstellung, optional Anzeigename, Artist-Name, Spotify-Artist-Link, Instagram-Handle.</li>
        <li><strong>Einreichungen:</strong> eingereichte Spotify-Tracks, gewählte Playlists und Tags, dein Pitch, Entscheidungen und Feedback.</li>
        <li><strong>Zahlungen:</strong> Credit-Käufe (Betrag, Zeitpunkt, Zahlungs-ID). Zahlungsdaten wie Kartennummern verarbeitet ausschließlich Stripe.</li>
        <li><strong>Track-Vergleich:</strong> Streaming-Zahlen, die du freiwillig einträgst (z. B. Streams aus Spotify for Artists), sind nur für dein Konto sichtbar und werden nicht an Kuratoren oder Dritte weitergegeben. Zusätzlich rufen wir öffentliche Kennzahlen zu deinen Songs ab (Deezer, optional Last.fm und YouTube); dabei werden Titel und Artist-Name übermittelt, keine Kontodaten. Du kannst eingetragene Zahlen mit der Kontolöschung entfernen lassen.</li>
        <li><strong>Technisch:</strong> Server-Logs (IP-Adresse, Zeitpunkt, Seite) und ein Sitzungs-Cookie für den Login.</li>
      </ul>
      <p>Rechtsgrundlage ist die Erfüllung des Nutzungsvertrags (Art. 6 Abs. 1 lit. b DSGVO), bei Logs unser berechtigtes Interesse am sicheren Betrieb (lit. f) und bei Rechnungsdaten gesetzliche Aufbewahrungspflichten (lit. c).</p>

      <h2>3. Weitergabe</h2>
      <p>Kuratoren der Playlists, bei denen du einreichst, sehen deinen Track, Artist-Namen, Instagram-Handle, Tags und Pitch. Wir setzen folgende Auftragsverarbeiter ein:</p>
      <ul>
        <li>Supabase Inc. (Datenbank und Login, Serverstandort EU/Frankfurt)</li>
        <li>Vercel Inc. (Hosting)</li>
        <li>Stripe Payments Europe Ltd. (Zahlungsabwicklung)</li>
        <li>STRATO GmbH (Versand von Benachrichtigungs-E-Mails, Serverstandort Deutschland)</li>
      </ul>
      <p>Soweit Daten in die USA übermittelt werden, erfolgt dies auf Grundlage des EU-US Data Privacy Framework bzw. von EU-Standardvertragsklauseln.</p>

      <h2>4. Spotify-Player</h2>
      <p>Zum Anhören von Songs binden wir den Spotify-Player ein. Beim Laden des Players wird eine Verbindung zu Spotify AB (Schweden) aufgebaut, dabei kann Spotify deine IP-Adresse und Cookies verarbeiten. Es gilt die Datenschutzerklärung von Spotify.</p>

      <h2>5. Speicherdauer</h2>
      <p>Kontodaten speichern wir, bis du dein Konto löschst. Das kannst du jederzeit selbst unter „Konto“ tun. Dein Konto wird dann sofort deaktiviert: Du kannst nichts mehr einreichen, und Kuratoren sehen deine offenen Einreichungen nicht mehr. Nach 30 Tagen löschen wir das Konto mit Profil, Einreichungen und Credit-Verlauf endgültig. Diese Frist schützt vor versehentlichem Löschen: Bis dahin kannst du dein Konto durch erneutes Anmelden wiederherstellen. Wenn du die Löschung per E-Mail verlangst, löschen wir auf Wunsch sofort.</p>
      <p>Zahlungsbelege (bei Stripe und in unserer Buchhaltung) bewahren wir gemäß Handels- und Steuerrecht bis zu 10 Jahre auf. Server-Logs werden nach spätestens 30 Tagen gelöscht.</p>

      <h2>6. Deine Rechte</h2>
      <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde, z. B. der Berliner Beauftragten für Datenschutz und Informationsfreiheit. Dein Profil und deine E-Mail-Adresse kannst du selbst unter „Konto“ ändern. Für alle anderen Anfragen schreib uns{I.email && <> an <a href={`mailto:${I.email}`}>{I.email}</a></>}.</p>
    </Prose>
  );
}
