import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseSpotifyId } from "@/lib/spotify";
import type { Metrics, Source } from "@/lib/track-stats";

export interface Song { id: string; title: string; artist_names: string[]; image_url: string | null; release_date: string | null }
type StatRow = { track_id: string; source: Source; metrics: Metrics; taken_at: string };

const SONG_COLS = "id, title, artist_names, image_url, release_date";

/** Alle Songs des Artists: eingereichte, Songs mit seiner Spotify-Artist-ID und von ihm selbst hinzugefügte. */
export async function loadSongs(supabase: SupabaseClient, profile: { id: string; spotify_artist_url: string | null }) {
  const artistId = profile.spotify_artist_url ? parseSpotifyId(profile.spotify_artist_url, "artist") : null;
  const [subs, own, added] = await Promise.all([
    supabase.from("submissions").select(`tracks(${SONG_COLS})`).eq("artist_id", profile.id).limit(500),
    artistId ? supabase.from("tracks").select(SONG_COLS).contains("artist_ids", [artistId]).limit(500) : Promise.resolve({ data: [] }),
    supabase.from("track_stats").select(`tracks(${SONG_COLS})`).eq("source", "manual").eq("artist_id", profile.id).limit(500),
  ]);
  const map = new Map<string, Song>();
  const take = (t: unknown) => { const s = t as Song | null; if (s?.id && !map.has(s.id)) map.set(s.id, s); };
  for (const r of (subs.data ?? []) as unknown as { tracks: Song | null }[]) take(r.tracks);
  for (const r of (own.data ?? []) as unknown as Song[]) take(r);
  for (const r of (added.data ?? []) as unknown as { tracks: Song | null }[]) take(r.tracks);
  return [...map.values()].sort((a, b) => (b.release_date ?? "").localeCompare(a.release_date ?? ""));
}

export interface Row { label: string; group: "release" | "open"; vals: (number | null)[] }
export interface Labels {
  s24: string; s7: string; s28: string; dzRank: string; dzFans: string; lfL: string; lfP: string; yt: string;
}

/** Vergleichstabelle für die gewählten Songs (Reihenfolge = ids). */
export async function loadRows(supabase: SupabaseClient, ids: string[], x: Labels): Promise<Row[]> {
  if (ids.length === 0) return [];
  const { data } = await supabase.from("track_stats").select("track_id, source, metrics, taken_at").in("track_id", ids).order("taken_at", { ascending: false }).returns<StatRow[]>();
  const stats = data ?? [];
  const pick = (id: string, src: Source, key: string) => {
    for (const s of stats) {
      if (s.track_id === id && s.source === src && typeof s.metrics[key] === "number") return s.metrics[key] as number;
    }
    return null;
  };
  const rows: Row[] = [
    { label: x.s24, group: "release", vals: ids.map((i) => pick(i, "manual", "streams_24h")) },
    { label: x.s7, group: "release", vals: ids.map((i) => pick(i, "manual", "streams_7d")) },
    { label: x.s28, group: "release", vals: ids.map((i) => pick(i, "manual", "streams_28d")) },
    { label: x.dzRank, group: "open", vals: ids.map((i) => pick(i, "deezer", "rank")) },
    { label: x.dzFans, group: "open", vals: ids.map((i) => pick(i, "deezer", "artist_fans")) },
    { label: x.lfL, group: "open", vals: ids.map((i) => pick(i, "lastfm", "listeners")) },
    { label: x.lfP, group: "open", vals: ids.map((i) => pick(i, "lastfm", "playcount")) },
    { label: x.yt, group: "open", vals: ids.map((i) => pick(i, "youtube", "views")) },
  ];
  return rows.filter((r) => r.group === "release" || r.vals.some((v) => v != null));
}
