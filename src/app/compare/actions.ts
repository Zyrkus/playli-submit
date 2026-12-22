"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveSpotifyInput, fetchTrack } from "@/lib/spotify";
import { FETCHERS, MAX_AGE_H, type Source } from "@/lib/track-stats";

/** Offene Kennzahlen (Deezer, Last.fm, YouTube) der gewählten Songs aktualisieren – gecacht. */
export async function refreshStats(trackIds: string[]) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const ids = [...new Set(trackIds)].slice(0, 6);
  const { data: tracks } = await supabase.from("tracks").select("id, title, artist_names").in("id", ids);
  if (!tracks?.length) return;
  const admin = createAdminClient();
  const { data: recent } = await admin
    .from("track_stats").select("track_id, source, taken_at").in("track_id", ids).neq("source", "manual")
    .gt("taken_at", new Date(Date.now() - 72 * 36e5).toISOString());
  for (const t of tracks) {
    for (const source of Object.keys(FETCHERS) as Exclude<Source, "manual">[]) {
      const fresh = (recent ?? []).some((r) => r.track_id === t.id && r.source === source && Date.now() - new Date(r.taken_at).getTime() < MAX_AGE_H[source] * 36e5);
      if (fresh) continue;
      const metrics = await FETCHERS[source](t.title, t.artist_names[0] ?? "");
      if (metrics) await admin.from("track_stats").insert({ track_id: t.id, source, metrics });
    }
  }
  revalidatePath("/compare");
}

const toNum = (v: FormDataEntryValue | null) => {
  const raw = String(v ?? "").trim();
  const n = Number(raw.replace(/[.\s]/g, "").replace(",", "."));
  return raw !== "" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

/**
 * Release-Fenster eintragen (Spotify for Artists): entweder die drei Summen
 * oder tägliche Streams ab Release (eine Zahl pro Zeile) – daraus werden 24 h / 7 Tage / 28 Tage berechnet.
 */
export async function saveWindows(formData: FormData) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const trackId = String(formData.get("track") ?? "");
  let s24 = toNum(formData.get("s24")), s7 = toNum(formData.get("s7")), s28 = toNum(formData.get("s28"));
  const daily = String(formData.get("daily") ?? "").split(/\r?\n/).map((l) => Number(l.trim().replace(/[.\s]/g, "").replace(",", "."))).filter((n) => Number.isFinite(n) && n >= 0);
  const text = String(formData.get("daily") ?? "").trim();
  if (text) {
    const sum = (n: number) => daily.slice(0, n).reduce((a, b) => a + b, 0);
    if (daily.length >= 1) s24 = Math.round(sum(1));
    if (daily.length >= 7) s7 = Math.round(sum(7));
    if (daily.length >= 28) s28 = Math.round(sum(28));
  }
  if (!trackId || (s24 == null && s7 == null && s28 == null)) return;
  await supabase.from("track_stats").insert({ track_id: trackId, source: "manual", artist_id: u.user.id, metrics: { streams_24h: s24, streams_7d: s7, streams_28d: s28 } });
  revalidatePath("/compare");
}

/** Song per Spotify-Link zur eigenen Liste hinzufügen. */
export async function addSong(formData: FormData) {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const id = await resolveSpotifyInput(String(formData.get("link") ?? ""), "track");
  if (!id) return;
  const admin = createAdminClient();
  let { data: track } = await admin.from("tracks").select("id").eq("spotify_id", id).maybeSingle();
  if (!track) {
    const info = await fetchTrack(id);
    if (!info) return;
    const { source, ...row } = info;
    void source;
    ({ data: track } = await admin.from("tracks").upsert(row, { onConflict: "spotify_id" }).select("id").single());
  }
  if (!track) return;
  await supabase.from("track_stats").insert({ track_id: track.id, source: "manual", artist_id: u.user.id, metrics: {} });
  revalidatePath("/compare");
}
