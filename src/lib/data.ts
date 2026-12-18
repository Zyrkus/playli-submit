import "server-only";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Playlist } from "@/lib/types";

export type PublicPlaylist = Playlist & {
  curators: { name: string; slug: string; is_playli: boolean } | null;
  /** Songs laut letztem Spotify-Abgleich. */
  track_count: number | null;
};

export async function getPublicPlaylists(): Promise<PublicPlaylist[]> {
  if (!supabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("playlists")
    .select("*, curators!inner(name, slug, is_playli, approved)")
    .eq("accepts_submissions", true)
    .eq("approved", true)
    .eq("curators.approved", true)
    .order("sort");
  const playlists = (data ?? []) as Omit<PublicPlaylist, "track_count">[];
  if (playlists.length === 0) return [];

  // Letzte Song-Anzahl je Playlist aus dem Abgleich-Verlauf (neueste zuerst).
  const { data: snaps } = await supabase
    .from("playlist_snapshots")
    .select("playlist_id, track_count")
    .in("playlist_id", playlists.map((p) => p.id))
    .not("track_count", "is", null)
    .order("taken_at", { ascending: false })
    .limit(playlists.length * 10);
  const latest = new Map<string, number>();
  for (const s of snaps ?? []) if (!latest.has(s.playlist_id)) latest.set(s.playlist_id, s.track_count);

  return playlists.map((p) => ({ ...p, track_count: latest.get(p.id) ?? null }));
}
