"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { FETCHERS, MAX_AGE_H, type Source } from "@/lib/track-stats";

/** Kennzahlen der gewählten (eigenen) Songs aktualisieren – je Quelle höchstens alle paar Stunden. */
export async function refreshStats(trackIds: string[]) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const ids = [...new Set(trackIds)].slice(0, 6);
  // Nur Songs, die der Nutzer selbst eingereicht hat
  const { data: subs } = await supabase.from("submissions").select("track_id, tracks(title, artist_names)").in("track_id", ids).eq("artist_id", u.user.id);
  const own = new Map<string, { title: string; artist: string }>();
  for (const s of (subs ?? []) as unknown as { track_id: string; tracks: { title: string; artist_names: string[] } | null }[]) {
    if (s.tracks) own.set(s.track_id, { title: s.tracks.title, artist: s.tracks.artist_names[0] ?? "" });
  }
  if (own.size === 0) return;
  const admin = createAdminClient();
  const { data: recent } = await admin
    .from("track_stats").select("track_id, source, taken_at").in("track_id", [...own.keys()]).neq("source", "manual")
    .gt("taken_at", new Date(Date.now() - 72 * 36e5).toISOString());
  for (const [trackId, t] of own) {
    for (const source of Object.keys(FETCHERS) as Exclude<Source, "manual">[]) {
      const fresh = (recent ?? []).some((r) => r.track_id === trackId && r.source === source && Date.now() - new Date(r.taken_at).getTime() < MAX_AGE_H[source] * 36e5);
      if (fresh) continue;
      const metrics = await FETCHERS[source](t.title, t.artist);
      if (metrics) await admin.from("track_stats").insert({ track_id: trackId, source, metrics });
    }
  }
  revalidatePath("/compare");
}

/** Streams aus Spotify for Artists (oder anderen Quellen) manuell eintragen. */
export async function saveManual(formData: FormData) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const trackId = String(formData.get("track") ?? "");
  const num = (k: string) => {
    const raw = String(formData.get(k) ?? "").trim();
    const v = Number(raw.replace(/[.\s]/g, "").replace(",", "."));
    return raw !== "" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
  };
  const metrics = { spotify_streams: num("streams"), spotify_listeners: num("listeners"), spotify_saves: num("saves"), days: num("days") ?? 28 };
  if (!trackId || metrics.spotify_streams == null && metrics.spotify_listeners == null && metrics.spotify_saves == null) return;
  await supabase.from("track_stats").insert({ track_id: trackId, source: "manual", artist_id: u.user.id, metrics });
  revalidatePath("/compare");
}
