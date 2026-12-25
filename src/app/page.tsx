import Link from "next/link";
import { PlaylistCard } from "@/components/PlaylistCard";
import { getPublicPlaylists } from "@/lib/data";
import { CREDIT_PACKS, euro } from "@/lib/config";
import { getT } from "@/lib/i18n/server";
import { LOCALE, tf } from "@/lib/i18n/dict";

export default async function Home() {
  const { lang, t } = await getT();
  const h = t.home;
  const locale = LOCALE[lang];
  const playlists = await getPublicPlaylists();
  const reach = playlists.reduce((s, p) => s + (p.followers ?? 0), 0);
  const songs = playlists.reduce((s, p) => s + (p.track_count ?? 0), 0);
  const covers = playlists.filter((p) => p.image_url).slice(0, 9);
  const nf = new Intl.NumberFormat(locale);
  const cheapest = Math.min(...CREDIT_PACKS.map((p) => Math.round(p.cents / p.credits)));

  return (
    <>
      <section className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="label">{h.kicker}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-black leading-tight sm:text-6xl">
            {h.h1a}<br /><span className="gradient-text">{h.h1b}</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">{h.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/submit" className="btn btn-primary">{h.ctaSubmit}</Link>
            <Link href="/playlists" className="btn btn-ghost">{h.ctaPlaylists}</Link>
          </div>
          {playlists.length > 0 && (
            <p className="mt-6 text-sm text-muted">
              {tf(h.openCount, { n: playlists.length })}
              {reach > 0 ? tf(h.reach, { n: nf.format(reach) }) : songs > 0 ? tf(h.songsTotal, { n: nf.format(songs) }) : null}
            </p>
          )}
          {covers.length > 0 && (
            <div className="mt-6 flex -space-x-3 sm:hidden" aria-hidden="true">
              {covers.slice(0, 7).map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.image_url!} alt="" className="size-14 rounded-xl border-2 border-bg object-cover shadow-md" loading="lazy" />
              ))}
            </div>
          )}
        </div>
        {covers.length >= 6 && (
          <div className="relative hidden sm:block" aria-hidden="true">
            <div className="absolute -inset-6 rounded-[2rem] bg-accent/10 blur-3xl" />
            <div className="relative grid grid-cols-3 gap-3 sm:rotate-[-3deg]">
              {covers.map((p, i) => (
                <a
                  key={p.id}
                  href={`https://open.spotify.com/playlist/${p.spotify_id}`}
                  target="_blank"
                  rel="noreferrer"
                  tabIndex={-1}
                  className={`block overflow-hidden rounded-2xl border border-line shadow-lg shadow-black/40 transition hover:scale-[1.03] ${i % 3 === 1 ? "translate-y-6" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image_url!} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {playlists.length > 0 && (
        <section className="mb-4 grid gap-4 sm:grid-cols-3">
          {[
            [String(playlists.length), h.statPlaylists],
            [h.statAnswerValue, h.statAnswer],
            [h.statRefundValue, h.statRefund],
          ].map(([value, label]) => (
            <div key={label} className="card p-5 text-center">
              <div className="gradient-text text-3xl font-black">{value}</div>
              <div className="mt-1 text-sm text-muted">{label}</div>
            </div>
          ))}
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        {h.steps.map(([title, text], i) => (
          <div key={title} className="card p-6">
            <div className="gradient-text text-3xl font-black">{i + 1}</div>
            <h3 className="mt-2 font-bold">{title}</h3>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="mt-20 grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <p className="label">{h.freeKicker}</p>
          <h3 className="mt-2 text-2xl font-bold">Free</h3>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            {h.free.map((x) => <li key={x}>✓ {x}</li>)}
            <li>– {h.freeMinus}</li>
          </ul>
        </div>
        <div className="card relative overflow-hidden p-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent to-accent-2" />
          <p className="label">{tf(h.premiumKicker, { price: euro(cheapest, locale) })}</p>
          <h3 className="mt-2 text-2xl font-bold">Premium</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {h.premium.map((x) => <li key={x}>✓ {x}</li>)}
          </ul>
          <Link href="/credits" className="btn btn-primary mt-6">{h.seeCredits}</Link>
        </div>
      </section>

      {playlists.length > 0 && (
        <section className="mt-20">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-bold">{h.openPlaylists}</h2>
            <Link href="/playlists" className="text-sm text-muted hover:text-ink">{h.seeAll}</Link>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {playlists.slice(0, 6).map((p) => <PlaylistCard key={p.id} p={p} t={t.playlists} locale={locale} />)}
          </div>
        </section>
      )}

      <section className="card mt-20 p-8">
        <h2 className="text-2xl font-bold">{h.promiseTitle}</h2>
        <p className="mt-3 max-w-3xl text-muted">{h.promise}</p>
      </section>
    </>
  );
}
