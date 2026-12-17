import "server-only";

/**
 * Spotify-Zugriff mit zwei Stufen:
 * 1. Web API (Client Credentials), wenn SPOTIFY_CLIENT_ID/SECRET gesetzt sind.
 *    Für kommerzielle Nutzung ist die Spotify-Business-Stufe nötig.
 * 2. Öffentlicher oEmbed-Fallback (Titel + Cover, ohne Schlüssel).
 */

const API = "https://api.spotify.com/v1";
type Kind = "track" | "playlist" | "artist";

export function parseSpotifyId(input: string, kind: Kind): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9]{22}$/.test(s)) return s;
  const uri = s.match(new RegExp(`^spotify:${kind}:([A-Za-z0-9]{22})$`));
  if (uri) return uri[1];
  const url = s.match(new RegExp(`open\\.spotify\\.com/(?:intl-[a-z-]+/)?(?:embed/)?${kind}/([A-Za-z0-9]{22})`));
  return url ? url[1] : null;
}

/** Kurzlinks (spotify.link, spoti.fi) auflösen. */
export async function resolveSpotifyInput(input: string, kind: Kind): Promise<string | null> {
  const direct = parseSpotifyId(input, kind);
  if (direct) return direct;
  if (!/^https:\/\/(spotify\.link|spoti\.fi)\//.test(input.trim())) return null;
  try {
    const res = await fetch(input.trim(), { redirect: "follow", cache: "no-store" });
    return parseSpotifyId(res.url, kind) ?? parseSpotifyId(await res.text(), kind);
  } catch {
    return null;
  }
}

let tokenCache: { token: string; exp: number } | null = null;

export const spotifyApiConfigured = () =>
  Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);

async function appToken(): Promise<string | null> {
  if (!spotifyApiConfigured()) return null;
  if (tokenCache && tokenCache.exp > Date.now() + 60_000) return tokenCache.token;
  const basic = Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function api<T>(path: string): Promise<T | null> {
  const token = await appToken();
  if (!token) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (res.status === 429 && attempt === 0) {
      const wait = Math.min(Number(res.headers.get("retry-after") ?? 2), 10);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (!res.ok) return null;
    return (await res.json()) as T;
  }
  return null;
}

async function oembed(kind: Kind, id: string) {
  try {
    const res = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${kind}/${id}`)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as { title?: string; thumbnail_url?: string };
  } catch {
    return null;
  }
}

type Img = { url: string; width?: number | null }[] | undefined;
const pickImage = (images: Img) => (images && images.length ? images[0].url : null);

export interface TrackInfo {
  spotify_id: string;
  title: string;
  artist_names: string[];
  artist_ids: string[];
  image_url: string | null;
  release_date: string | null;
  duration_ms: number | null;
  explicit: boolean | null;
  source: "api" | "oembed";
}

export async function fetchTrack(id: string): Promise<TrackInfo | null> {
  const t = await api<{
    name: string;
    artists: { id: string; name: string }[];
    album: { images: Img; release_date?: string };
    duration_ms: number;
    explicit: boolean;
  }>(`/tracks/${id}`);
  if (t) {
    return {
      spotify_id: id,
      title: t.name,
      artist_names: t.artists.map((a) => a.name),
      artist_ids: t.artists.map((a) => a.id),
      image_url: pickImage(t.album?.images),
      release_date: t.album?.release_date ?? null,
      duration_ms: t.duration_ms,
      explicit: t.explicit,
      source: "api",
    };
  }
  const o = await oembed("track", id);
  if (!o?.title) return null;
  return {
    spotify_id: id,
    title: o.title,
    artist_names: [],
    artist_ids: [],
    image_url: o.thumbnail_url ?? null,
    release_date: null,
    duration_ms: null,
    explicit: null,
    source: "oembed",
  };
}

export interface PlaylistInfo {
  name: string;
  description: string | null;
  image_url: string | null;
  followers: number | null;
  track_count: number | null;
}

export async function fetchPlaylist(id: string): Promise<PlaylistInfo | null> {
  const p = await api<{
    name: string;
    description?: string;
    images: Img;
    followers?: { total: number };
    tracks?: { total: number };
    items?: { total: number };
  }>(`/playlists/${id}?fields=name,description,images,followers(total),tracks(total),items(total)`);
  if (p) {
    return {
      name: p.name,
      description: p.description ? p.description.replace(/<[^>]+>/g, "") : null,
      image_url: pickImage(p.images),
      followers: p.followers?.total ?? null,
      track_count: p.items?.total ?? p.tracks?.total ?? null,
    };
  }
  const o = await oembed("playlist", id);
  if (!o?.title) return null;
  return { name: o.title, description: null, image_url: o.thumbnail_url ?? null, followers: null, track_count: null };
}

/** Track-IDs einer Playlist in Reihenfolge (nur mit API). */
export async function fetchPlaylistTrackIds(id: string): Promise<string[] | null> {
  type Page = {
    items: { item?: { id?: string } | null; track?: { id?: string } | null }[];
    next: string | null;
  };
  const ids: string[] = [];
  for (const endpoint of ["items", "tracks"]) {
    let path: string | null = `/playlists/${id}/${endpoint}?limit=100&offset=0`;
    let ok = false;
    while (path) {
      const page: Page | null = await api<Page>(path);
      if (!page) break;
      ok = true;
      for (const it of page.items) {
        const tid = it.item?.id ?? it.track?.id;
        if (tid) ids.push(tid);
      }
      path = page.next ? page.next.replace(API, "") : null;
      if (ids.length > 2000) break;
    }
    if (ok) return ids;
  }
  return null;
}
