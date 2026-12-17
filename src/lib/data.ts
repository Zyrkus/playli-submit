import "server-only";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Playlist } from "@/lib/types";

export type PublicPlaylist = Playlist & { curators: { name: string; is_playli: boolean } | null };

export async function getPublicPlaylists(): Promise<PublicPlaylist[]> {
  if (!supabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("playlists")
    .select("*, curators!inner(name, is_playli, approved)")
    .eq("accepts_submissions", true)
    .eq("curators.approved", true)
    .order("sort");
  return (data ?? []) as PublicPlaylist[];
}
