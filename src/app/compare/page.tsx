import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { LOCALE } from "@/lib/i18n/dict";
import { refreshStats, saveManual } from "./actions";
import type { Metrics, Source } from "@/lib/track-stats";

const TXT = {
  de: {
    title: "Track-Vergleich", lead: "Vergleiche deine Songs nebeneinander. Spotify gibt Streams und Hörer nicht über die API frei – deshalb nutzen wir offene Quellen und deine eigenen Zahlen aus Spotify for Artists.",
    pick: "Songs wählen (2–4)", compare: "Vergleichen", refresh: "Zahlen aktualisieren", none: "Du hast noch keine Songs eingereicht.",
    metric: "Kennzahl", dzRank: "Deezer-Rang", dzFans: "Deezer-Fans (Artist)", lfL: "Last.fm Hörer", lfP: "Last.fm Wiedergaben", yt: "YouTube-Aufrufe",
    sStreams: "Spotify-Streams (eigene Angabe)", sListeners: "Spotify-Hörer (eigene Angabe)", sSaves: "Spotify-Saves (eigene Angabe)",
    best: "Bester Wert", manual: "Eigene Zahlen eintragen", manualLead: "Aus Spotify for Artists → Musik → Song → Zeitraum wählen.",
    song: "Song", streams: "Streams", listeners: "Hörer", saves: "Saves", days: "Tage", save: "Speichern", missing: "Keine Daten gefunden",
    rankHint: "Deezer-Rang: je höher, desto beliebter.", pickMore: "Wähle mindestens zwei Songs.", back: "Zurück",
  },
  en: {
    title: "Track comparison", lead: "Compare your songs side by side. Spotify does not release streams or listeners via its API, so we use open sources plus your own numbers from Spotify for Artists.",
    pick: "Pick songs (2–4)", compare: "Compare", refresh: "Refresh numbers", none: "You haven't submitted any songs yet.",
    metric: "Metric", dzRank: "Deezer rank", dzFans: "Deezer fans (artist)", lfL: "Last.fm listeners", lfP: "Last.fm plays", yt: "YouTube views",
    sStreams: "Spotify streams (self-reported)", sListeners: "Spotify listeners (self-reported)", sSaves: "Spotify saves (self-reported)",
    best: "Best value", manual: "Add your own numbers", manualLead: "From Spotify for Artists → Music → song → choose a period.",
    song: "Song", streams: "Streams", listeners: "Listeners", saves: "Saves", days: "Days", save: "Save", missing: "No data found",
    rankHint: "Deezer rank: higher means more popular.", pickMore: "Pick at least two songs.", back: "Back",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  return { title: TXT[lang].title };
}

type SubRow = { track_id: string; tracks: { id: string; title: string; artist_names: string[]; image_url: string | null } | null };
type StatRow = { track_id: string; source: Source; metrics: Metrics; taken_at: string };

export default async function Compare({ searchParams }: PageProps<"/compare">) {
  const sp = await searchParams;
  const { lang } = await getT();
  const x = TXT[lang];
  const L = LOCALE[lang];
  const { supabase, profile } = await requireUser("/compare");

  const { data: subs } = await supabase
    .from("submissions").select("track_id, tracks(id, title, artist_names, image_url)").eq("artist_id", profile.id).order("created_at", { ascending: false }).limit(300).returns<SubRow[]>();
  const songs = new Map<string, NonNullable<SubRow["tracks"]>>();
  for (const s of subs ?? []) if (s.tracks && !songs.has(s.track_id)) songs.set(s.track_id, s.tracks);

  const raw = sp.t;
  const wanted = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter((id) => songs.has(id)).slice(0, 4);
  const sel = wanted.map((id) => songs.get(id)!);

  const { data: stats } = wanted.length
    ? await supabase.from("track_stats").select("track_id, source, metrics, taken_at").in("track_id", wanted).order("taken_at", { ascending: false }).returns<StatRow[]>()
    : { data: [] as StatRow[] };
  const latest = (id: string, src: Source) => (stats ?? []).find((s) => s.track_id === id && s.source === src)?.metrics ?? null;
  const num = (m: Metrics | null, k: string) => (m && typeof m[k] === "number" ? (m[k] as number) : null);

  const rows: { label: string; vals: (number | null)[] }[] = [
    { label: x.sStreams, vals: wanted.map((id) => num(latest(id, "manual"), "spotify_streams")) },
    { label: x.sListeners, vals: wanted.map((id) => num(latest(id, "manual"), "spotify_listeners")) },
    { label: x.sSaves, vals: wanted.map((id) => num(latest(id, "manual"), "spotify_saves")) },
    { label: x.dzRank, vals: wanted.map((id) => num(latest(id, "deezer"), "rank")) },
    { label: x.dzFans, vals: wanted.map((id) => num(latest(id, "deezer"), "artist_fans")) },
    { label: x.lfL, vals: wanted.map((id) => num(latest(id, "lastfm"), "listeners")) },
    { label: x.lfP, vals: wanted.map((id) => num(latest(id, "lastfm"), "playcount")) },
    { label: x.yt, vals: wanted.map((id) => num(latest(id, "youtube"), "views")) },
  ].filter((r) => r.vals.some((v) => v != null));

  async function refresh() {
    "use server";
    await refreshStats(wanted);
  }

  return (
    <div className="py-12">
      <Link href="/dashboard" className="text-sm text-muted hover:underline">← {x.back}</Link>
      <h1 className="mt-2 text-3xl font-black">{x.title}</h1>
      <p className="mt-2 max-w-2xl text-muted">{x.lead}</p>

      {songs.size === 0 ? (
        <div className="card mt-8 p-8 text-center text-muted">{x.none}</div>
      ) : (
        <form className="card mt-8 p-5" method="get">
          <h2 className="font-bold">{x.pick}</h2>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {[...songs.values()].map((t) => (
              <label key={t.id} className="flex items-center gap-3 rounded-lg border border-line p-2">
                <input type="checkbox" name="t" value={t.id} defaultChecked={wanted.includes(t.id)} />
                <span className="font-medium">{t.title}</span>
                <span className="text-xs text-muted">{t.artist_names.join(", ")}</span>
              </label>
            ))}
          </div>
          <button className="btn btn-primary mt-4">{x.compare}</button>
        </form>
      )}

      {sel.length === 1 && <p className="mt-6 text-sm text-muted">{x.pickMore}</p>}
      {sel.length >= 2 && (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">{x.rankHint}</p>
            <form action={refresh}><button className="btn btn-ghost">{x.refresh}</button></form>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-2">{x.metric}</th>
                  {sel.map((t) => <th key={t.id} className="py-2 pr-2">{t.title}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={sel.length + 1} className="py-6 text-muted">{x.missing}</td></tr>}
                {rows.map((r) => {
                  const max = Math.max(...r.vals.map((v) => v ?? 0));
                  return (
                    <tr key={r.label} className="border-t border-line">
                      <td className="py-3 text-muted">{r.label}</td>
                      {r.vals.map((v, i) => (
                        <td key={i} className="py-3 pr-2">
                          <div className={v != null && v === max && max > 0 ? "font-bold" : ""} title={v != null && v === max && max > 0 ? x.best : undefined}>{fmt(v, L)}</div>
                          <div className="mt-1 h-1.5 rounded bg-surface-2"><div className="h-1.5 rounded bg-ink" style={{ width: `${v && max ? Math.round((100 * v) / max) : 0}%` }} /></div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="card mt-10 p-5">
            <h2 className="font-bold">{x.manual}</h2>
            <p className="mt-1 text-sm text-muted">{x.manualLead}</p>
            <form action={saveManual} className="mt-4 grid gap-3 md:grid-cols-6">
              <select name="track" className="input md:col-span-2" aria-label={x.song}>
                {sel.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
              <input name="streams" inputMode="numeric" placeholder={x.streams} className="input" />
              <input name="listeners" inputMode="numeric" placeholder={x.listeners} className="input" />
              <input name="saves" inputMode="numeric" placeholder={x.saves} className="input" />
              <input name="days" inputMode="numeric" placeholder={`${x.days} (28)`} className="input" />
              <button className="btn btn-primary md:col-span-6 md:w-fit">{x.save}</button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
