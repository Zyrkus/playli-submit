import type { Metadata } from "next";
import { Prose } from "@/components/Prose";

export const metadata: Metadata = { title: "FAQ" };

const QA: [string, string][] = [
  ["Kann ich mir einen Platz in einer Playlist kaufen?", "Nein. Credits bezahlen die garantierte, schnelle Prüfung und schriftliches Feedback. Ob ein Song aufgenommen wird, hängt nur davon ab, ob er passt. Das schützt die Qualität der Listen und damit auch deinen Song."],
  ["Was ist der Unterschied zwischen Free und Premium?", "Free: begrenzt pro Woche, wir hören rein, sobald Zeit ist, Antwort bis 30 Tage. Premium: Antwort garantiert in 48 Stunden mit Feedback, auch bei einer Absage. Ohne Antwort in der Frist bekommst du die Credits automatisch zurück."],
  ["Welche Songs passen?", "Veröffentlichte Songs auf Spotify, die in eine unserer Playlists passen. Nutze die Tags beim Einreichen, dann zeigen wir dir die besten Treffer mit Match-Wert."],
  ["Wann ist mein Song in der Playlist?", "Angenommene Songs kommen beim nächsten Update der Liste rein. Im Dashboard siehst du, sobald er gefunden wurde, inklusive Position und Follower-Entwicklung."],
  ["Kann ich denselben Song mehrfach einreichen?", "Pro Playlist einmal. Nach einer Absage mit Feedback kannst du eine neue Version als eigenen Track einreichen."],
  ["Bin ich Kurator und kann mitmachen?", "Wir öffnen Playli Submit nach und nach für unabhängige Kuratoren aus der GSA-Region. Bewirb dich über „Kurator werden“."],
];

export default function FAQ() {
  return (
    <Prose>
      <h1>Häufige Fragen</h1>
      {QA.map(([q, a]) => (
        <div key={q}><h2>{q}</h2><p>{a}</p></div>
      ))}
    </Prose>
  );
}
