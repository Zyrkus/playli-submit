import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { fmt, isoFromNow } from "@/lib/format";
import { Cover } from "@/components/PlaylistCard";
import { Sparkline, Stat, StatusBadge, TierBadge, dateDE, timeLeft } from "@/components/ui";
import type { Status, Tier } from "@/lib/types";
import { saveProfile } from "./actions";

export const metadata: Metadata = { title: "Dashboard" };

type Row = {
  id: string; status: Status; tier: Tier; feedback: string | null; created_at: string; due_at: string | null;
  match_score: number | null; playlist_id: string;
  tracks: { title: string; artist_names: string[]; image_url: string | null; spotify_id: string } | null;
  playlists: { name: string; spotify_id: string; followers: number | null } | null;
};
type Placement = {
  submission_id: string; playlist_id: string; position: number | null; first_seen_at: string | null;
  last_seen_at: string | null; removed_at: string | null;
  tracks: { title: string } | null; playlists: { name: string; spotify_id: string; followers: number | null } | null;
};

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const sp = await searchParams;
  const { supabase, profile } = await requireUser("/dashboard");

  const [{ data: subs }, { data: placements }] = await Promise.all([
    supabase
      .from("submissions")
      .select("id, status, tier, feedback, created_at, due_at, match_score, playlist_id, tracks(title, artist_names, image_url, spotify_id), playlists(name, spotify_id, followers)")
      .eq("artist_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(200)
      .returns<Row[]>(),
    supabase
      .from("placements")
      .select("submission_id, playlist_id, position, first_seen_at, last_seen_at, removed_at, tracks(title), playlists(name, spotify_id, followers)")
      .returns<Placement[]>(),
  ]);

  const rows = subs ?? [];
  const decided = rows.filter((r) => r.status === "accepted" || r.status === "declined");
  const accepted = rows.filter((r) => r.status === "accepted");
  const rate = decided.length ? Math.round((100 * accepted.length) / decided.length) : null;
  const reach = (placements ?? []).filter((p) => !p.removed_at).reduce((s, p) => s + (p.playlists?.followers ?? 0), 0);

  // Follower-Verlauf der Playlists mit Platzierung (30 Tage)
  const plIds = [...new Set((placements ?? []).map((p) => p.playlist_id))];
  const since = isoFromNow(-30 * 24);
  const { data: snaps } = plIds.length
    ? await supabase.from("playlist_snapshots").select("playlist_id, followers, taken_at").in("playlist_id", plIds).gt("taken_at", since).order("taken_at")
    : { data: [] as { playlist_id: string; followers: number | null; taken_at: string }[] };
  const trend = (id: string) => (snaps ?? []).filter((s) => s.playlist_id === id && s.followers != null).map((s) => s.followers as number);

  return (
    <div className="py-12">
      {sp.eingereicht && (
        <div className="mb-6 rounded-xl border border-ok/40 bg-ok/10 p-4 text-sm">
          ✓ Bei {String(sp.eingereicht)} Playlist(s) eingereicht. Du bekommst eine E-Mail, sobald entschieden ist.
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">Hi {profile.artist_name ?? profile.display_name} 👋</h1>
          <p className="mt-1 text-muted">{profile.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/submit" className="btn btn-primary">Neuer Song</Link>
          <form action="/auth/signout" method="post"><button className="btn btn-ghost">Abmelden</button></form>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Credits" value={profile.credits} hint={<Link href="/credits" className="underline">aufladen</Link>} />
        <Stat label="Einreichungen" value={rows.length} hint={`${rows.filter((r) => r.status === "pending").length} offen`} />
        <Stat label="Annahmequote" value={rate == null ? "–" : `${rate}%`} hint={`${accepted.length} angenommen`} />
        <Stat label="Reichweite" value={fmt(reach)} hint="Follower deiner aktiven Platzierungen" />
      </div>

      {(placements ?? []).length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">Deine Platzierungen</h2>
          <p className="mt-1 text-sm text-muted">Wird täglich bei Spotify geprüft: Position und Follower-Verlauf (30 Tage).</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-muted">
                <tr><th className="py-2">Song</th><th>Playlist</th><th>Position</th><th>Follower</th><th>Verlauf</th><th>Seit</th></tr>
              </thead>
              <tbody>
                {(placements ?? []).map((p) => (
                  <tr key={p.submission_id} className="border-t border-line">
                    <td className="py-3 font-medium">{p.tracks?.title}</td>
                    <td><a className="hover:underline" target="_blank" rel="noreferrer" href={`https://open.spotify.com/playlist/${p.playlists?.spotify_id}`}>{p.playlists?.name}</a></td>
                    <td>{p.removed_at ? <span className="text-muted">entfernt</span> : p.position ? `#${p.position}` : <span className="text-muted">wird eingepflegt</span>}</td>
                    <td>{fmt(p.playlists?.followers)}</td>
                    <td><Sparkline values={trend(p.playlist_id)} /></td>
                    <td className="text-muted">{dateDE(p.first_seen_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-12">
        <h2 className="text-xl font-bold">Einreichungen</h2>
        {rows.length === 0 ? (
          <div className="card mt-4 p-8 text-center text-muted">
            Noch nichts eingereicht. <Link href="/submit" className="text-ink underline">Jetzt ersten Song einreichen</Link>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {rows.map((r) => (
              <div key={r.id} className="card flex gap-4 p-4">
                <Cover src={r.tracks?.image_url ?? null} alt={r.tracks?.title ?? ""} size={56} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{r.tracks?.title}</span>
                    <span className="text-muted">→ {r.playlists?.name}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <StatusBadge status={r.status} /> <TierBadge tier={r.tier} />
                    <span>{dateDE(r.created_at)}</span>
                    {r.status === "pending" && <span>{timeLeft(r.due_at)}</span>}
                    {r.status === "expired" && r.tier === "premium" && <span>Credits erstattet</span>}
                    {r.match_score != null && <span>Match {r.match_score}%</span>}
                  </div>
                  {r.feedback && <p className="mt-2 rounded-lg bg-surface-2 p-3 text-sm">„{r.feedback}“</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12 grid gap-6 md:grid-cols-2">
        <form action={saveProfile} className="card space-y-3 p-6">
          <h2 className="font-bold">Artist-Profil</h2>
          <input name="artist_name" defaultValue={profile.artist_name ?? ""} placeholder="Artist- oder Label-Name" className="input" />
          <input name="spotify_artist_url" defaultValue={profile.spotify_artist_url ?? ""} placeholder="Spotify-Artist-Link" className="input" />
          <input name="instagram" defaultValue={profile.instagram ?? ""} placeholder="Instagram @handle" className="input" />
          <button className="btn btn-ghost">Speichern</button>
        </form>
        <div className="card p-6">
          <h2 className="font-bold">Selbst Playlists kuratieren?</h2>
          <p className="mt-2 text-sm text-muted">
            Wir öffnen Playli Submit nach und nach für weitere Kuratoren aus der GSA-Region. Bewirb dich mit deinen Listen.
          </p>
          <Link href="/curator/apply" className="btn btn-ghost mt-4">Als Kurator bewerben</Link>
        </div>
      </section>
    </div>
  );
}
