import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchPlaylistTrackIds, spotifyApiConfigured } from "@/lib/spotify";
import { syncPlaylists } from "@/lib/playlist-sync";
import { mailLayout, sendMail } from "@/lib/email";
import { SITE } from "@/lib/config";
import { DICTS } from "@/lib/i18n/dict";

export const maxDuration = 300;

/**
 * Täglicher Lauf (Vercel Cron, siehe vercel.json):
 * 1. Überfällige Einreichungen schließen, Premium-Credits erstatten
 * 2. Follower-Stand jeder Playlist sichern (Analytics)
 * 3. Prüfen, ob angenommene Tracks wirklich in der Playlist stehen (Position)
 * 4. Kuratoren an bald fällige Premium-Einreichungen erinnern
 * 5. Konten endgültig löschen, deren 30-Tage-Frist abgelaufen ist
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = createAdminClient();
  const report: Record<string, unknown> = {};

  // 1 – Ablauf + Erstattung
  const { data: expired, error: expErr } = await db.rpc("expire_and_refund");
  report.expired = expErr ? expErr.message : expired;

  // 5 – Abgelaufene Löschvormerkungen endgültig löschen (früh, damit nichts mehr an sie geht)
  const { data: toDelete } = await db
    .from("profiles").select("id")
    .not("deletion_requested_at", "is", null)
    .lt("deletion_requested_at", new Date(Date.now() - 30 * 864e5).toISOString());
  let deleted = 0;
  for (const p of toDelete ?? []) {
    const { error } = await db.auth.admin.deleteUser(p.id);
    if (error) console.error("[cron] Konto-Löschung fehlgeschlagen", p.id, error.message);
    else deleted++;
  }
  report.accountsDeleted = deleted;

  // 2 – Cover, Namen, Follower + Snapshots
  report.playlists = await syncPlaylists(db);

  // 3 – Platzierungen prüfen (nur mit Spotify-API möglich)
  if (spotifyApiConfigured()) {
    const { data: open } = await db
      .from("placements")
      .select("id, playlist_id, first_seen_at, tracks(spotify_id), playlists(spotify_id)")
      .is("removed_at", null)
      .returns<{ id: string; playlist_id: string; first_seen_at: string | null; tracks: { spotify_id: string } | null; playlists: { spotify_id: string } | null }[]>();
    const byPlaylist = new Map<string, typeof open>();
    for (const pl of open ?? []) byPlaylist.set(pl.playlist_id, [...(byPlaylist.get(pl.playlist_id) ?? []), pl]);
    let checked = 0;
    const now = new Date().toISOString();
    for (const [, items] of byPlaylist) {
      const spotifyPl = items?.[0]?.playlists?.spotify_id;
      if (!spotifyPl || !items) continue;
      const ids = await fetchPlaylistTrackIds(spotifyPl);
      if (!ids) continue;
      for (const it of items) {
        const idx = it.tracks ? ids.indexOf(it.tracks.spotify_id) : -1;
        if (idx >= 0) {
          await db.from("placements").update({
            position: idx + 1, last_seen_at: now, checked_at: now, ...(it.first_seen_at ? {} : { first_seen_at: now }),
          }).eq("id", it.id);
        } else {
          await db.from("placements").update({
            checked_at: now, position: null, ...(it.first_seen_at ? { removed_at: now } : {}),
          }).eq("id", it.id);
        }
        checked++;
      }
    }
    report.placements_checked = checked;
  }

  // 4 – Erinnerung an Kuratoren
  const soon = new Date(Date.now() + 18 * 36e5).toISOString();
  const { data: due } = await db
    .from("submissions")
    .select("id, playlists(curators(owner_id))")
    .eq("status", "pending").eq("tier", "premium").lt("due_at", soon)
    .returns<{ id: string; playlists: { curators: { owner_id: string | null } | null } | null }[]>();
  const perOwner = new Map<string, number>();
  for (const d of due ?? []) {
    const o = d.playlists?.curators?.owner_id;
    if (o) perOwner.set(o, (perOwner.get(o) ?? 0) + 1);
  }
  if (perOwner.size) {
    const { data: owners } = await db.from("profiles").select("id, email, lang").in("id", [...perOwner.keys()]);
    for (const o of owners ?? []) {
      const en = o.lang === "en";
      const n = perOwner.get(o.id);
      await sendMail(
        o.email,
        en ? `⏰ ${n} Premium submission(s) due soon` : `⏰ ${n} Premium-Einreichung(en) bald fällig`,
        mailLayout(
          en
            ? `<p>Please decide by tomorrow, otherwise the credits are refunded automatically.</p><p><a href="${SITE.url}/curator">${DICTS.en.cur.queue}</a></p>`
            : `<p>Bitte bis morgen entscheiden, sonst werden die Credits automatisch erstattet.</p><p><a href="${SITE.url}/curator">${DICTS.de.cur.queue}</a></p>`,
        ),
      ).catch(() => false);
    }
  }
  report.reminders = perOwner.size;

  return NextResponse.json({ ok: true, ...report });
}
