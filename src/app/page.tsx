import Link from "next/link";
import { PlaylistCard } from "@/components/PlaylistCard";
import { getPublicPlaylists } from "@/lib/data";
import { CREDIT_PACKS, euro } from "@/lib/config";

export default async function Home() {
  const playlists = await getPublicPlaylists();
  const reach = playlists.reduce((s, p) => s + (p.followers ?? 0), 0);

  return (
    <>
      <section className="py-16 sm:py-24">
        <p className="label">Playlist-Netzwerk aus Deutschland, Österreich &amp; der Schweiz</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-black leading-tight sm:text-6xl">
          Deine Musik.<br /><span className="gradient-text">Unsere Playlists.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          Reiche deinen Song direkt bei den Playli-Playlists ein. Wir hören alles selbst, antworten ehrlich
          und nehmen auf, was passt: Deutschrap, Schlager, LoFi, House und mehr.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/submit" className="btn btn-primary">Song einreichen</Link>
          <Link href="/playlists" className="btn btn-ghost">Alle Playlists ansehen</Link>
        </div>
        {playlists.length > 0 && (
          <p className="mt-6 text-sm text-muted">
            {playlists.length} Playlists offen für Einreichungen
            {reach > 0 && <> · {new Intl.NumberFormat("de-DE").format(reach)} Follower gesamt</>}
          </p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["1", "Link einfügen", "Spotify-Link deines Songs einfügen, Genre und Stimmung wählen."],
          ["2", "Passende Listen", "Wir zeigen dir, welche Playlists am besten passen, mit Match-Wert."],
          ["3", "Antwort bekommen", "Annahme oder ehrliches Feedback, per E-Mail und im Dashboard."],
        ].map(([n, t, d]) => (
          <div key={n} className="card p-6">
            <div className="gradient-text text-3xl font-black">{n}</div>
            <h3 className="mt-2 font-bold">{t}</h3>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section className="mt-20 grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <p className="label">Kostenlos</p>
          <h3 className="mt-2 text-2xl font-bold">Free</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            <li>✓ 3 Einreichungen pro Woche</li>
            <li>✓ Wird gehört, sobald Zeit ist</li>
            <li>✓ Antwort innerhalb von 30 Tagen</li>
            <li>– Feedback nur bei Annahme garantiert</li>
          </ul>
        </div>
        <div className="card relative overflow-hidden p-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent to-accent-2" />
          <p className="label">Ab {euro(Math.min(...CREDIT_PACKS.map((p) => Math.round(p.cents / p.credits))))} pro Playlist</p>
          <h3 className="mt-2 text-2xl font-bold">Premium</h3>
          <ul className="mt-4 space-y-2 text-sm">
            <li>✓ Garantierte Antwort in 48 Stunden</li>
            <li>✓ Schriftliches Feedback auch bei Absage</li>
            <li>✓ Unbegrenzt viele Einreichungen</li>
            <li>✓ Keine Antwort? Credits automatisch zurück</li>
          </ul>
          <Link href="/credits" className="btn btn-primary mt-6">Credits ansehen</Link>
        </div>
      </section>

      {playlists.length > 0 && (
        <section className="mt-20">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-bold">Offene Playlists</h2>
            <Link href="/playlists" className="text-sm text-muted hover:text-ink">Alle ansehen →</Link>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {playlists.slice(0, 6).map((p) => <PlaylistCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      <section className="card mt-20 p-8">
        <h2 className="text-2xl font-bold">Unser Versprechen</h2>
        <p className="mt-3 max-w-3xl text-muted">
          Platzierungen sind bei Playli nicht käuflich. Mit Credits bezahlst du die garantierte, schnelle Prüfung
          durch echte Menschen und schriftliches Feedback. Ob ein Song in eine Playlist kommt, entscheidet allein,
          ob er passt. So bleiben unsere Listen gut, und genau davon profitiert dein Song.
        </p>
      </section>
    </>
  );
}
