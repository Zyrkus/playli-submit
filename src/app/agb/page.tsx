import type { Metadata } from "next";
import { GermanOnlyNote, Prose } from "@/components/Prose";
import { IMPRESSUM as I } from "@/lib/config";

export const metadata: Metadata = { title: "AGB" };

export default function AGB() {
  return (
    <Prose>
      <GermanOnlyNote />
      <h1>Allgemeine Geschäftsbedingungen</h1>
      <h2>1. Anbieter und Leistung</h2>
      <p>Playli Submit ist ein Angebot der {I.firma}, {I.strasse}, {I.ort}. Artists und Labels können Musik bei Playlists des Playli-Netzwerks und freigeschalteter Kuratoren zur Prüfung einreichen.</p>
      <h2>2. Keine bezahlte Platzierung</h2>
      <p>Mit Credits wird ausschließlich die garantierte Prüfung einer Einreichung innerhalb der angegebenen Frist und ein schriftliches Feedback bezahlt. Ein Anspruch auf Aufnahme in eine Playlist, auf eine bestimmte Position oder auf Streams besteht nicht. Kuratoren entscheiden frei nach musikalischer Passung.</p>
      <h2>3. Credits</h2>
      <ul>
        <li>Credits werden über Stripe gekauft und nach Zahlungseingang gutgeschrieben. Sie verfallen nicht und sind nicht übertragbar oder auszahlbar.</li>
        <li>Wird eine Premium-Einreichung nicht innerhalb der garantierten Frist beantwortet, werden die dafür eingesetzten Credits automatisch erstattet.</li>
        <li>Kostenlose Einreichungen sind auf ein Wochenkontingent begrenzt und werden ohne Antwortgarantie bearbeitet.</li>
        <li>Du kannst dein Konto jederzeit selbst löschen. Es wird sofort deaktiviert und nach 30 Tagen endgültig gelöscht; bis dahin kannst du es wiederherstellen. Mit der endgültigen Löschung verfallen nicht genutzte Credits. Dein Widerrufsrecht nach Ziffer 4 bleibt unberührt.</li>
      </ul>
      <h2>4. Widerrufsrecht</h2>
      <p>Verbraucher haben ein 14-tägiges Widerrufsrecht ab Kauf. Es erlischt für Credits, die mit ausdrücklicher Zustimmung bereits für Einreichungen eingesetzt wurden. Nicht genutzte Credits erstatten wir bei Widerruf innerhalb der Frist vollständig. Der Widerruf ist formlos per E-Mail möglich{I.email && <> an <a href={`mailto:${I.email}`}>{I.email}</a></>}.</p>
      <h2>5. Pflichten der Nutzer</h2>
      <p>Du darfst nur Musik einreichen, an der du die nötigen Rechte hast oder die du im Auftrag der Rechteinhaber einreichst. Künstlich erzeugte Streams, Bot-Traffic und Mehrfachkonten sind untersagt und führen zur Sperrung.</p>
      <h2>6. Kuratoren</h2>
      <ul>
        <li>Externe Kuratoren werden nach Bewerbung von uns freigeschaltet. Playlists müssen sich an Hörer in Deutschland, Österreich und der Schweiz richten; ausgenommen sind LoFi-Playlists, die international sein dürfen. Jede neue Playlist prüfen wir vor der Veröffentlichung. Wir können Kuratoren und Playlists jederzeit sperren, insbesondere bei Verdacht auf Bot-Follower oder künstliche Streams.</li>
        <li>Kuratoren erhalten für jede fristgerecht beantwortete Premium-Einreichung einen festen Betrag pro eingesetztem Credit – bei Annahme und bei Ablehnung mit Feedback gleichermaßen. Die Vergütung gilt ausschließlich dem Anhören und der Bewertung, nicht einer Platzierung. Kuratoren dürfen für die Aufnahme in eine Playlist keine Zahlungen verlangen oder annehmen.</li>
        <li>Die aktuellen Beträge, die Auszahlungsgrenze und die Empfehlungsprovision stehen auf der Seite „Für Kuratoren“. Änderungen gelten für künftige Reviews und werden vorab angekündigt.</li>
        <li>Empfehlungsprovision: Für Artists, die sich über den persönlichen Link eines Kurators neu registrieren, erhält dieser für den angegebenen Zeitraum einen prozentualen Anteil am Netto-Betrag ihrer Credit-Käufe. Eigenkäufe und Mehrfachkonten sind ausgeschlossen.</li>
        <li>Vergütet werden nur Credits, die der Artist gekauft hat; von Playli geschenkte Credits begründen keinen Verdienst. Verdienst wird nach einer Haltefrist von 14 Tagen auszahlbar. Wird eine Zahlung erstattet oder zurückgebucht, können wir den darauf beruhenden Verdienst und Empfehlungsprovisionen verrechnen.</li>
        <li>Auszahlungen erfolgen auf Anfrage per PayPal oder Banküberweisung, in der Regel innerhalb von 7 Tagen. Wir erstellen dafür eine Gutschrift. Kuratoren sind für die Versteuerung ihrer Einnahmen selbst verantwortlich.</li>
        <li>Bei Verstößen (z. B. Platzierung gegen Bezahlung, Bot-Traffic, unzureichendes Feedback) können wir Guthaben aus betroffenen Reviews einbehalten.</li>
      </ul>
      <h2>7. Haftung</h2>
      <p>Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie nach dem Produkthaftungsgesetz, im Übrigen nur bei Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren, vertragstypischen Schaden.</p>
      <h2>8. Schlussbestimmungen</h2>
      <p>Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Zwingende Verbraucherschutzvorschriften des Wohnsitzstaates bleiben unberührt.</p>
    </Prose>
  );
}
