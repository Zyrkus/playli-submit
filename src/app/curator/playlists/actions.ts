"use server";

import { notifyAdmin, escapeHtml } from "@/lib/email";
import { SITE } from "@/lib/config";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fetchPlaylist, resolveSpotifyInput } from "@/lib/spotify";
import { getT } from "@/lib/i18n/server";
import { tf } from "@/lib/i18n/dict";

export type PlState = { error?: string; ok?: string };

const parseTags = (raw: string) =>
  [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 12);

/** Fokus DE/AT/CH; international nur für LoFi-Listen. */
const parseMarket = (raw: FormDataEntryValue | null, tags: string[]) =>
  raw === "lofi_intl" ? (tags.includes("lofi") ? "lofi_intl" : null) : "gsa";

export async function addPlaylist(_: PlState, form: FormData): Promise<PlState> {
  const { t } = await getT();
  const curatorId = String(form.get("curator_id"));
  const id = await resolveSpotifyInput(String(form.get("link") ?? ""), "playlist");
  if (!id) return { error: t.cur.errLink };
  const info = await fetchPlaylist(id);
  if (!info) return { error: t.cur.errNotFound };
  const tags = parseTags(String(form.get("tags") ?? ""));
  const market = parseMarket(form.get("market"), tags);
  if (!market) return { error: t.cur.errMarket };
  const supabase = await createClient();
  const { error } = await supabase.from("playlists").insert({
    curator_id: curatorId,
    spotify_id: id,
    name: info.name,
    description: info.description,
    image_url: info.image_url,
    followers: info.followers,
    tags,
    market,
  });
  if (error) return { error: error.code === "23505" ? t.cur.errExists : t.errors.unknown };
  const { data: cur } = await supabase.from("curators").select("name, is_playli").eq("id", curatorId).single();
  if (cur && !cur.is_playli) {
    await notifyAdmin(
      "Neue Playlist zur Prüfung",
      `<p><b>${escapeHtml(cur.name)}</b> hat <a href="https://open.spotify.com/playlist/${id}">${escapeHtml(info.name)}</a> eingetragen.</p>
       <p><a href="${SITE.url}/admin">Im Admin-Bereich prüfen und freigeben</a></p>`,
    ).catch(() => false);
  }
  revalidatePath("/curator/playlists");
  return { ok: tf(cur && !cur.is_playli ? t.cur.addedReview : t.cur.added, { name: info.name }) };
}

export async function updatePlaylist(form: FormData) {
  const supabase = await createClient();
  const cost = Math.min(10, Math.max(1, Number(form.get("premium_cost") ?? 1) || 1));
  const tags = parseTags(String(form.get("tags") ?? ""));
  await supabase
    .from("playlists")
    .update({
      tags,
      market: parseMarket(form.get("market"), tags) ?? "gsa",
      accepts_submissions: form.get("accepts_submissions") === "on",
      allow_free: form.get("allow_free") === "on",
      premium_cost: cost,
      sort: Number(form.get("sort") ?? 100) || 100,
    })
    .eq("id", String(form.get("id")));
  revalidatePath("/curator/playlists");
}

export async function refreshPlaylist(form: FormData) {
  const supabase = await createClient();
  const { data: pl } = await supabase.from("playlists").select("spotify_id").eq("id", String(form.get("id"))).single();
  if (!pl) return;
  const info = await fetchPlaylist(pl.spotify_id);
  if (!info) return;
  await supabase
    .from("playlists")
    .update({ name: info.name, image_url: info.image_url, ...(info.followers != null ? { followers: info.followers } : {}) })
    .eq("id", String(form.get("id")));
  revalidatePath("/curator/playlists");
}

/** Löscht nur Playlists ohne Einreichungen – sonst wird sie nur geschlossen (Credits/Historie bleiben erhalten). */
export async function deletePlaylist(form: FormData) {
  const id = String(form.get("id"));
  const supabase = await createClient();
  const { count } = await supabase.from("submissions").select("id", { count: "exact", head: true }).eq("playlist_id", id);
  if ((count ?? 0) > 0) {
    await supabase.from("playlists").update({ accepts_submissions: false }).eq("id", id);
  } else {
    await supabase.from("playlists").delete().eq("id", id);
  }
  revalidatePath("/curator/playlists");
}

