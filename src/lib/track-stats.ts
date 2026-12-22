import "server-only";

/**
 * Streaming-Kennzahlen je Song aus offenen Quellen.
 * Spotify gibt Streams, monatliche Hörer und Charts über die API nicht frei – deshalb:
 *  - Deezer (kein Schlüssel): Rang (höher = beliebter) und Fans des Artists
 *  - Last.fm (LASTFM_API_KEY): Hörer und Wiedergaben des Songs
 *  - YouTube (YOUTUBE_API_KEY): Aufrufe des besten Treffers
 *  - manuell: vom Artist eingetragene Streams (Spotify for Artists)
 */

export type Metrics = Record<string, number | string | null>;
export type Source = "deezer" | "lastfm" | "youtube" | "manual";
export const MAX_AGE_H: Record<Exclude<Source, "manual">, number> = { deezer: 12, lastfm: 12, youtube: 72 };

const norm = (s: string) =>
  s.toLowerCase().replace(/\(.*?\)|\[.*?\]|- .*$/g, " ").normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

async function json<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface DzSearch { data?: { id: number; title: string; rank?: number; link: string; artist?: { id: number; name: string } }[] }
export async function fetchDeezer(title: string, artist: string): Promise<Metrics | null> {
  const q = encodeURIComponent(`artist:"${artist}" track:"${title}"`);
  const s = await json<DzSearch>(`https://api.deezer.com/search?q=${q}&limit=10`);
  const hit = s?.data?.find((d) => norm(d.title) === norm(title) && norm(d.artist?.name ?? "") === norm(artist));
  if (!hit) return null;
  const a = hit.artist ? await json<{ nb_fan?: number }>(`https://api.deezer.com/artist/${hit.artist.id}`) : null;
  return { rank: hit.rank ?? null, artist_fans: a?.nb_fan ?? null, link: hit.link };
}

export async function fetchLastfm(title: string, artist: string): Promise<Metrics | null> {
  const key = process.env.LASTFM_API_KEY;
  if (!key) return null;
  const u = `https://ws.audioscrobbler.com/2.0/?method=track.getInfo&format=json&autocorrect=1&api_key=${key}&artist=${encodeURIComponent(artist)}&track=${encodeURIComponent(title)}`;
  const j = await json<{ track?: { listeners?: string; playcount?: string } }>(u);
  if (!j?.track) return null;
  return { listeners: Number(j.track.listeners ?? 0), playcount: Number(j.track.playcount ?? 0) };
}

export async function fetchYoutube(title: string, artist: string): Promise<Metrics | null> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;
  const q = encodeURIComponent(`${artist} ${title}`);
  const s = await json<{ items?: { id: { videoId: string } }[] }>(
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=${q}&key=${key}`,
  );
  const id = s?.items?.[0]?.id.videoId;
  if (!id) return null;
  const v = await json<{ items?: { statistics?: { viewCount?: string; likeCount?: string } }[] }>(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${id}&key=${key}`,
  );
  const st = v?.items?.[0]?.statistics;
  if (!st) return null;
  return { views: Number(st.viewCount ?? 0), likes: Number(st.likeCount ?? 0), link: `https://youtu.be/${id}` };
}

export const FETCHERS: Record<Exclude<Source, "manual">, typeof fetchDeezer> = {
  deezer: fetchDeezer,
  lastfm: fetchLastfm,
  youtube: fetchYoutube,
};
