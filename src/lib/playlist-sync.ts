import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchPlaylist } from "@/lib/spotify";

/** Name, Cover und (mit API) Follower aller Playlists von Spotify holen und Verlauf speichern. */
export async function syncPlaylists(db: SupabaseClient) {
  const { data: playlists } = await db.from("playlists").select("id, spotify_id");
  let updated = 0;
  let snapshots = 0;
  for (const p of playlists ?? []) {
    const info = await fetchPlaylist(p.spotify_id);
    if (!info) continue;
    await db
      .from("playlists")
      .update({
        name: info.name,
        ...(info.image_url ? { image_url: info.image_url } : {}),
        ...(info.followers != null ? { followers: info.followers } : {}),
      })
      .eq("id", p.id);
    updated++;
    if (info.followers != null || info.track_count != null) {
      await db.from("playlist_snapshots").insert({ playlist_id: p.id, followers: info.followers, track_count: info.track_count });
      snapshots++;
    }
  }
  return { total: playlists?.length ?? 0, updated, snapshots };
}
