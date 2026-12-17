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
  const cheapest = Math.min(...CREDIT_PACKS.map((p) => Math.round(p.cents / p.credits)));

  return (
    <>
      <section className="py-16 sm:py-24">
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
            {reach > 0 && tf(h.reach, { n: new Intl.NumberFormat(locale).format(reach) })}
          </p>
        )}
      </section>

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
