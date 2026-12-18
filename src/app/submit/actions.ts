"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchTrack, resolveSpotifyInput } from "@/lib/spotify";
import { matchScore } from "@/lib/match";
import { ALL_TAGS } from "@/lib/config";
import type { Track } from "@/lib/types";
import { getT } from "@/lib/i18n/server";
import { dbError } from "@/lib/i18n/dict";

export type LookupResult =
  | { ok: true; track: Track; alreadySubmitted: string[]; needsArtist: boolean }
  | { ok: false; error: string };

export async function lookupTrack(input: string): Promise<LookupResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: t.submit.errLogin };

  const id = await resolveSpotifyInput(input, "track");
  if (!id) return { ok: false, error: t.submit.errLink };

  const { data: existing } = await supabase.from("tracks").select("*").eq("spotify_id", id).maybeSingle<Track>();
  let track = existing;
  // Ältere Einträge ohne Artist (aus dem oEmbed-Fallback) einmal nachladen.
  if (track && track.artist_names.length === 0) {
    const info = await fetchTrack(id);
    if (info && info.artist_names.length > 0) {
      const { source: _s, spotify_id: _id, ...patch } = info;
      void _s; void _id;
      const { data } = await createAdminClient().from("tracks").update(patch).eq("id", track.id).select("*").single<Track>();
      if (data) track = data;
    }
  }
  if (!track) {
    const info = await fetchTrack(id);
    if (!info) return { ok: false, error: t.submit.errNotFound };
    const { source: _source, ...row } = info;
    void _source;
    const admin = createAdminClient();
    const { data, error } = await admin.from("tracks").upsert(row, { onConflict: "spotify_id" }).select("*").single<Track>();
    if (error || !data) return { ok: false, error: t.submit.errSave };
    track = data;
  }

  const { data: subs } = await supabase
    .from("submissions")
    .select("playlist_id")
    .eq("track_id", track.id)
    .eq("artist_id", auth.user.id);

  return {
    ok: true,
    track,
    alreadySubmitted: (subs ?? []).map((s) => s.playlist_id),
    needsArtist: track.artist_names.length === 0,
  };
}

const SubmitSchema = z.object({
  trackId: z.uuid(),
  playlistIds: z.array(z.uuid()).min(1).max(20),
  tier: z.enum(["free", "premium"]),
  pitch: z.string().max(600).default(""),
  tags: z.array(z.string()).max(6),
  artistName: z.string().max(120).optional(),
});

export async function submitTrack(raw: z.input<typeof SubmitSchema>): Promise<{ error: string } | never> {
  const { t } = await getT();
  const parsed = SubmitSchema.safeParse(raw);
  if (!parsed.success) return { error: t.submit.errInput };
  const input = parsed.data;
  const tags = input.tags.filter((t) => ALL_TAGS.includes(t));

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: t.submit.errLogin };

  // Artist-Name nachtragen, falls Spotify ihn nicht geliefert hat (oEmbed-Fallback)
  if (input.artistName?.trim()) {
    const admin = createAdminClient();
    await admin
      .from("tracks")
      .update({ artist_names: [input.artistName.trim()] })
      .eq("id", input.trackId)
      .eq("artist_names", "{}");
  }

  const { data: playlists } = await supabase.from("playlists").select("id, tags").in("id", input.playlistIds);
  const scoreById = new Map((playlists ?? []).map((p) => [p.id, matchScore(tags, p)]));

  const { error } = await supabase.rpc("submit_track", {
    p_track_id: input.trackId,
    p_playlist_ids: input.playlistIds,
    p_tier: input.tier,
    p_pitch: input.pitch,
    p_tags: tags,
    p_scores: input.playlistIds.map((id) => scoreById.get(id) ?? 0),
  });
  if (error) return { error: dbError(t, error.message) };
  revalidatePath("/", "layout"); // Credit-Stand im Header aktualisieren
  redirect(`/dashboard?eingereicht=${input.playlistIds.length}`);
}
