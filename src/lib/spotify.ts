import "server-only";

/**
 * Spotify-Zugriff mit zwei Stufen:
 * 1. Web API (Client Credentials), wenn SPOTIFY_CLIENT_ID/SECRET gesetzt sind.
 *    Für kommerzielle Nutzung ist die Spotify-Business-Stufe nötig.
 * 2. Öffentliche Song-Seite (Meta-Tags: Titel, Artists, Cover, Datum, Dauer – ohne Schlüssel).
 * 3. oEmbed-Fallback (nur Titel + Cover).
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
  source: "api" | "page" | "oembed";
}


const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeHtml = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? m,
  );

/** Alle <meta property|name=… content=…> der Seite, Mehrfachwerte in Reihenfolge. */
function metaTags(html: string) {
  const out = new Map<string, string[]>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const content = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1];
    if (!key || content == null) continue;
    out.set(key, [...(out.get(key) ?? []), decodeHtml(content).trim()]);
  }
  return out;
}

const UA = "PlayliSubmitBot/1.0 (+https://submit.playli.de)";

/** Artists aus dem öffentlichen Spotify-Player (Links auf /artist/…). */
async function embedArtists(id: string): Promise<{ names: string[]; ids: string[] }> {
  try {
    const res = await fetch(`https://open.spotify.com/embed/track/${id}`, { cache: "no-store", headers: { "user-agent": UA } });
    if (!res.ok) return { names: [], ids: [] };
    const html = await res.text();
    const seen = new Map<string, string>();
    for (const m of html.matchAll(/<a\b[^>]*href="https:\/\/open\.spotify\.com\/artist\/([A-Za-z0-9]{22})[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const name = decodeHtml(m[2].replace(/<[^>]+>/g, "")).trim();
      if (name && !seen.has(m[1])) seen.set(m[1], name);
    }
    return { names: [...seen.values()], ids: [...seen.keys()] };
  } catch {
    return { names: [], ids: [] };
  }
}

/** Song-Infos aus der öffentlichen Spotify-Seite (open.spotify.com/track/…). */
export async function fetchTrackPage(id: string): Promise<TrackInfo | null> {
  let html: string;
  try {
    const res = await fetch(`https://open.spotify.com/track/${id}`, {
      cache: "no-store",
      // Ehrliche Bot-Kennung: Browser bekommen nur die App-Hülle ohne Meta-Daten.
      headers: { "user-agent": UA, "accept-language": "de-DE,de;q=0.9,en;q=0.8" },
    });
    if (!res.ok) {
      console.warn("[spotify-page] HTTP", res.status, res.url);
      return null;
    }
    html = await res.text();
  } catch (e) {
    console.warn("[spotify-page] fetch failed", String(e));
    return null;
  }
  const m = metaTags(html);
  const one = (k: string) => m.get(k)?.[0] || null;
  const title = one("og:title");
  if (!title || !m.has("music:musician_description")) {
    console.warn("[spotify-page] meta", { len: html.length, title: !!title, keys: [...m.keys()].slice(0, 30) });
  }
  if (!title) return null;

  const artistIds = (m.get("music:musician") ?? [])
    .map((u) => u.match(/artist\/([A-Za-z0-9]{22})/)?.[1])
    .filter((x): x is string => !!x);
  let names = (m.get("music:musician_description") ?? []).filter(Boolean);
  if (names.length === 1 && artistIds.length > 1) names = names[0].split(/,\s*/);
  if (names.length === 0) {
    // Fallback: „Artist A, Artist B · Album · Song · 2024“
    const first = one("og:description")?.split(" · ")[0];
    if (first) names = first.split(/,\s*/);
  }
  let ids = artistIds;
  if (names.length === 0) {
    const e = await embedArtists(id);
    names = e.names;
    if (ids.length === 0) ids = e.ids;
  }
  const seconds = Number(one("music:duration"));
  const release = one("music:release_date");

  return {
    spotify_id: id,
    title,
    artist_names: names.map((n) => n.trim()).filter(Boolean).slice(0, 10),
    artist_ids: ids.slice(0, 10),
    image_url: one("og:image"),
    release_date: release && /^\d{4}(-\d{2}){0,2}$/.test(release) ? release : null,
    duration_ms: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : null,
    explicit: null,
    source: "page",
  };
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
  const page = await fetchTrackPage(id);
  if (page) return page;
  const [o, e] = await Promise.all([oembed("track", id), embedArtists(id)]);
  if (!o?.title) return null;
  return {
    spotify_id: id,
    title: o.title,
    artist_names: e.names,
    artist_ids: e.ids,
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
  const page = await fetchPlaylistPage(id);
  if (page) return page;
  const o = await oembed("playlist", id);
  if (!o?.title) return null;
  return { name: o.title, description: null, image_url: o.thumbnail_url ?? null, followers: null, track_count: null };
}

/** Playlist-Infos aus der öffentlichen Spotify-Seite (ohne Follower – die gibt es nur über die API). */
async function fetchPlaylistPage(id: string): Promise<PlaylistInfo | null> {
  try {
    const res = await fetch(`https://open.spotify.com/playlist/${id}`, {
      cache: "no-store",
      headers: { "user-agent": UA, "accept-language": "de-DE,de;q=0.9,en;q=0.8" },
    });
    if (!res.ok) return null;
    const m = metaTags(await res.text());
    const one = (k: string) => m.get(k)?.[0] || null;
    const name = one("og:title");
    if (!name) return null;
    const desc = one("og:description");
    const count = Number(one("music:song_count"));
    return {
      name,
      // Spotifys Standardtext („Playlist · Playli · 50 items“) ist keine echte Beschreibung.
      description: desc && !/^Playlist\s·/.test(desc) ? desc : null,
      image_url: one("og:image"),
      followers: null,
      track_count: Number.isInteger(count) && count >= 0 ? count : null,
    };
  } catch {
    return null;
  }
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
