import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublicPlaylists } from "@/lib/data";
import { getT } from "@/lib/i18n/server";
import { LOCALE, tf } from "@/lib/i18n/dict";
import { PlaylistCard } from "@/components/PlaylistCard";
import { isTop, statRates, type CuratorStats } from "@/lib/curator-stats";

type Curator = { id: string; name: string; slug: string; bio: string | null; website: string | null; is_playli: boolean };

async function load(slug: string) {
  const supabase = await createClient();
  const { data: cur } = await supabase
    .from("curators").select("id, name, slug, bio, website, is_playli").eq("slug", slug).eq("approved", true).maybeSingle<Curator>();
  if (!cur) return null;
  const [{ data: stats }, playlists] = await Promise.all([
    supabase.from("curator_stats").select("*").eq("curator_id", cur.id).maybeSingle<CuratorStats>(),
    getPublicPlaylists(),
  ]);
  return { cur, stats, playlists: playlists.filter((p) => p.curator_id === cur.id) };
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  const { t } = await getT();
  if (!data) return { title: t.cprof.notFound };
  return {
    title: `${data.cur.name} – Playli Submit`,
    description: data.cur.bio?.slice(0, 160) ?? tf(t.cprof.curatorBy, { name: data.cur.name }),
  };
}

export default async function CuratorProfile({ params }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { cur, stats, playlists } = data;
  const { lang, t } = await getT();
  const p = t.cprof;
  const r = statRates(stats);
  const top = isTop(stats);
  const songs = playlists.reduce((s, x) => s + (x.track_count ?? 0), 0);
  const covers = playlists.filter((x) => x.image_url).slice(0, 4);
  const website = cur.website && /^https?:\/\//.test(cur.website) ? cur.website : null;

  const facts = [
    { label: p.reviews, value: r.reviews > 0 ? String(r.reviews) : null },
    { label: p.responseRate, value: r.responseRate != null ? `${r.responseRate} %` : null },
    { label: p.avgResponse, value: r.avgHours != null ? tf(p.hours, { n: Math.max(r.avgHours, 1) }) : null },
    { label: p.acceptRate, value: r.acceptRate != null ? `${r.acceptRate} %` : null },
  ].filter((f) => f.value);

  return (
    <div className="py-12">
      <section className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
        <div>
          <p className="label">{p.kicker}</p>
          <h1 className="mt-2 text-4xl font-black sm:text-5xl">
            {cur.name}
            {top && <span className="ml-3 rounded-full bg-accent px-3 py-1 align-middle text-sm font-semibold text-accent-ink">{t.earn.topBadge}</span>}
          </h1>
          {cur.bio && <p className="mt-4 max-w-2xl whitespace-pre-line text-muted">{cur.bio}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {playlists.length > 0 && <Link href={`/submit?kurator=${cur.slug}`} className="btn btn-primary">{tf(p.submitHere, { name: cur.name })}</Link>}
            {website && <a href={website} target="_blank" rel="noreferrer nofollow" className="btn btn-ghost">{website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>}
          </div>
          <p className="mt-4 text-sm text-muted">
            {playlists.length} {p.playlists}
            {songs > 0 && tf(t.home.songsTotal, { n: new Intl.NumberFormat(LOCALE[lang]).format(songs) })}
          </p>
        </div>
        {covers.length >= 2 && (
          <div className="hidden grid-cols-2 gap-2 md:grid" aria-hidden="true">
            {covers.map((x) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={x.id} src={x.image_url!} alt="" className="size-28 rounded-2xl border border-line object-cover shadow-lg shadow-black/40" />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-4">
        {facts.length === 0 ? (
          <div className="card p-5 text-sm text-muted sm:col-span-4">{p.noStats}</div>
        ) : (
          facts.map((f) => (
            <div key={f.label} className="card p-5">
              <div className="label">{f.label}</div>
              <div className="mt-1 text-2xl font-black">{f.value}</div>
            </div>
          ))
        )}
      </section>

      {playlists.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">{p.playlists}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {playlists.map((x) => <PlaylistCard key={x.id} p={x} t={t.playlists} locale={LOCALE[lang]} />)}
          </div>
        </section>
      )}
    </div>
  );
}
