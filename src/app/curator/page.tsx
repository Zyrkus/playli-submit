import Link from "next/link";
import type { Metadata } from "next";
import { requireCurator } from "@/lib/auth";
import { isoFromNow } from "@/lib/format";
import { Cover } from "@/components/PlaylistCard";
import { Stat, StatusBadge, TierBadge, dateFmt, timeLeft } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { LOCALE, tf } from "@/lib/i18n/dict";
import type { Status, Tier } from "@/lib/types";
import { DecisionForm } from "./DecisionForm";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.curator };
}

type Row = {
  id: string; tier: Tier; status: Status; pitch: string | null; tags: string[]; match_score: number | null;
  due_at: string | null; created_at: string; feedback: string | null; playlist_id: string;
  tracks: { title: string; artist_names: string[]; image_url: string | null; spotify_id: string; release_date: string | null } | null;
  playlists: { name: string } | null;
  artist: { artist_name: string | null; email: string | null; instagram: string | null; spotify_artist_url: string | null } | null;
};

const SELECT =
  "id, tier, status, pitch, tags, match_score, due_at, created_at, feedback, playlist_id, tracks(title, artist_names, image_url, spotify_id, release_date), playlists(name), artist:profiles!artist_id!inner(artist_name, email, instagram, spotify_artist_url, deletion_requested_at)";

export default async function CuratorPage({ searchParams }: PageProps<"/curator">) {
  const sp = await searchParams;
  const { lang, t } = await getT();
  const c = t.cur;
  const view = sp.ansicht === "erledigt" ? "done" : "queue";
  const playlistFilter = typeof sp.playlist === "string" ? sp.playlist : null;
  const { supabase, curators } = await requireCurator();

  const { data: playlists } = await supabase
    .from("playlists").select("id, name").in("curator_id", curators.map((c) => c.id)).order("sort");
  const plIds = (playlists ?? []).map((p) => p.id);
  const ids = playlistFilter && plIds.includes(playlistFilter) ? [playlistFilter] : plIds;

  let q = supabase.from("submissions").select(SELECT).in("playlist_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  q = view === "queue"
    ? q.eq("status", "pending").is("artist.deletion_requested_at", null).order("tier", { ascending: false }).order("due_at", { ascending: true })
    : q.neq("status", "pending").order("decided_at", { ascending: false });
  const { data: rows } = await q.limit(view === "queue" ? 25 : 50).returns<Row[]>();

  const [{ count: openPremium }, { count: openFree }, { count: overdue }, { data: settings }] = await Promise.all([
    supabase.from("submissions").select("id, artist:profiles!artist_id!inner(deletion_requested_at)", { count: "exact", head: true }).in("playlist_id", plIds).eq("status", "pending").is("artist.deletion_requested_at", null).eq("tier", "premium"),
    supabase.from("submissions").select("id, artist:profiles!artist_id!inner(deletion_requested_at)", { count: "exact", head: true }).in("playlist_id", plIds).eq("status", "pending").is("artist.deletion_requested_at", null).eq("tier", "free"),
    supabase.from("submissions").select("id, artist:profiles!artist_id!inner(deletion_requested_at)", { count: "exact", head: true }).in("playlist_id", plIds).eq("status", "pending").is("artist.deletion_requested_at", null).eq("tier", "premium").lt("due_at", isoFromNow(12)),
    supabase.from("settings").select("min_feedback_chars").single(),
  ]);
  const minChars = settings?.min_feedback_chars ?? 20;

  const link = (params: Record<string, string | null>) => {
    const u = new URLSearchParams();
    const merged = { ansicht: view === "done" ? "erledigt" : null, playlist: playlistFilter, ...params };
    Object.entries(merged).forEach(([k, v]) => v && u.set(k, v));
    const s = u.toString();
    return `/curator${s ? `?${s}` : ""}`;
  };

  return (
    <div className="py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">{c.title}</h1>
          <p className="mt-1 text-muted">{curators.map((c) => c.name).join(", ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {curators.some((x) => !x.is_playli) && <Link href="/curator/earnings" className="btn btn-ghost">{c.earnings}</Link>}
          <Link href="/curator/playlists" className="btn btn-ghost">{c.manage}</Link>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-4">
        <Stat label={c.openPremium} value={openPremium ?? 0} />
        <Stat label={c.openFree} value={openFree ?? 0} />
        <Stat label={c.dueSoon} value={<span className={(overdue ?? 0) > 0 ? "text-warn" : ""}>{overdue ?? 0}</span>} />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <Link href={link({ ansicht: null })} className="chip" data-on={view === "queue"}>{c.queue}</Link>
        <Link href={link({ ansicht: "erledigt" })} className="chip" data-on={view === "done"}>{c.done}</Link>
        <span className="mx-2 h-5 w-px bg-line" />
        <Link href={link({ playlist: null })} className="chip" data-on={!playlistFilter}>{c.all}</Link>
        {(playlists ?? []).map((p) => (
          <Link key={p.id} href={link({ playlist: p.id })} className="chip" data-on={playlistFilter === p.id}>{p.name.split(" – ")[0]}</Link>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {(rows ?? []).length === 0 && (
          <div className="card p-10 text-center text-muted">{view === "queue" ? c.emptyQueue : c.emptyDone}</div>
        )}
        {(rows ?? []).map((r) => (
          <article key={r.id} className="card p-5">
            <div className="flex gap-4">
              <Cover src={r.tracks?.image_url ?? null} alt={r.tracks?.title ?? ""} size={64} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <TierBadge tier={r.tier} />
                  {view === "done" && <StatusBadge status={r.status} labels={t.status} />}
                  {r.status === "pending" && r.tier === "premium" && <span className="text-xs text-warn">{timeLeft(r.due_at, t.time)}</span>}
                  <span className="text-xs text-muted">→ {r.playlists?.name}</span>
                  {r.match_score != null && <span className="text-xs text-muted">{tf(t.dash.match, { n: r.match_score })}</span>}
                </div>
                <div className="mt-1 font-semibold">{r.tracks?.title}</div>
                <div className="text-sm text-muted">
                  {r.tracks?.artist_names.join(", ") || r.artist?.artist_name}
                  {r.artist?.instagram && <> · {r.artist.instagram}</>}
                  {r.tracks?.release_date && <> · {tf(c.release, { date: r.tracks.release_date })}</>}
                  {" · "}{tf(c.submittedOn, { date: dateFmt(r.created_at, LOCALE[lang]) })}
                </div>
              </div>
            </div>
            {r.tracks && (
              <iframe
                title={r.tracks.title}
                src={`https://open.spotify.com/embed/track/${r.tracks.spotify_id}?theme=0`}
                className="mt-4 h-20 w-full rounded-xl"
                allow="encrypted-media"
                loading="lazy"
              />
            )}
            {r.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {r.tags.map((t) => <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{t}</span>)}
              </div>
            )}
            {r.pitch && <p className="mt-3 whitespace-pre-line rounded-lg bg-surface-2 p-3 text-sm">{r.pitch}</p>}
            {r.status === "pending" ? (
              <DecisionForm id={r.id} premium={r.tier === "premium"} minChars={minChars} t={c} />
            ) : (
              r.feedback && <p className="mt-3 text-sm text-muted">{tf(c.feedback, { text: r.feedback })}</p>
            )}
            {r.status === "accepted" && r.tracks && (
              <a href={`https://open.spotify.com/track/${r.tracks.spotify_id}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm underline">
                {c.openTrack}
              </a>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
