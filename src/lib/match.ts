import type { Playlist } from "./types";

/** Passung 0–100: Anteil der gewählten Artist-Tags, die die Playlist trägt (max. 4 zählen). */
export function matchScore(artistTags: string[], playlist: Pick<Playlist, "tags">): number {
  if (artistTags.length === 0) return 0;
  const set = new Set(playlist.tags.map((t) => t.toLowerCase()));
  const hits = artistTags.filter((t) => set.has(t.toLowerCase())).length;
  return Math.min(100, Math.round((100 * hits) / Math.min(artistTags.length, 4)));
}

export function rankPlaylists<T extends Pick<Playlist, "tags">>(artistTags: string[], playlists: T[]) {
  return playlists
    .map((p) => ({ playlist: p, score: matchScore(artistTags, p) }))
    .sort((a, b) => b.score - a.score);
}

/** Welche der gewählten Artist-Tags die Playlist trägt (für „Warum passt das?“). */
export function matchedTags(artistTags: string[], playlist: Pick<Playlist, "tags">): string[] {
  const set = new Set(playlist.tags.map((t) => t.toLowerCase()));
  return artistTags.filter((t) => set.has(t.toLowerCase()));
}
