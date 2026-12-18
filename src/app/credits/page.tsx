import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { CREDIT_PACKS, euro } from "@/lib/config";
import { stripeConfigured } from "@/lib/stripe";
import { dateFmt } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { LOCALE, tf } from "@/lib/i18n/dict";
import { buyPack } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.credits };
}

export default async function CreditsPage({ searchParams }: PageProps<"/credits">) {
  const sp = await searchParams;
  const { lang, t } = await getT();
  const c = t.credits;
  const chosen = CREDIT_PACKS.find((p) => p.id === sp.paket)?.id
    ?? CREDIT_PACKS.find((p) => "highlight" in p && p.highlight)?.id;
  const L = LOCALE[lang];
  const { supabase, profile } = await requireUser("/credits");
  const { data: ledger } = await supabase
    .from("credit_ledger").select("id, delta, reason, created_at, amount_cents")
    .order("created_at", { ascending: false }).limit(30);

  return (
    <div className="py-12">
      <h1 className="text-3xl font-black">{c.title}</h1>
      <p className="mt-2 text-muted">{tf(c.lead, { n: profile.credits })}</p>

      {sp.bezahlt && (
        <div className="mt-6 rounded-xl border border-ok/40 bg-ok/10 p-4 text-sm">
          {c.paid}
        </div>
      )}
      {sp.fehler === "zustimmung" && (
        <div className="mt-6 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm">{c.needConsent}</div>
      )}

      {!stripeConfigured() ? (
        <div className="card mt-8 p-6 text-muted">{c.soon}</div>
      ) : (
        <form key={chosen} action={buyPack} className="mt-8">
          <div className="grid gap-4 md:grid-cols-3">
            {CREDIT_PACKS.map((p) => (
              <label key={p.id} className="group card relative cursor-pointer p-6 transition hover:!border-accent/50 has-[:checked]:!border-accent has-[:checked]:!bg-accent/10 has-[:checked]:ring-2 has-[:checked]:ring-accent/40">
                {"highlight" in p && p.highlight && (
                  <span className="absolute right-4 top-4 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-ink">{c.popular}</span>
                )}
                <input type="radio" name="pack" value={p.id} defaultChecked={p.id === chosen} className="sr-only" />
                <div className="flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full border border-line group-has-[:checked]:border-accent group-has-[:checked]:bg-accent"><span className="size-1.5 rounded-full bg-accent-ink opacity-0 group-has-[:checked]:opacity-100" /></span>
                  <span className="label">{c.packs[p.id] ?? p.label}</span>
                </div>
                <div className="mt-2 text-4xl font-black">{p.credits}</div>
                <div className="text-sm text-muted">{c.unit}</div>
                <div className="mt-4 text-xl font-bold">{euro(p.cents, L)}</div>
                <div className="text-xs text-muted">{tf(c.perCredit, { price: euro(Math.round(p.cents / p.credits), L) })}</div>
              </label>
            ))}
          </div>
          <label className="mt-6 flex items-start gap-3 text-sm text-muted">
            <input type="checkbox" name="consent" required className="mt-1 size-4 accent-[#23addc]" />
            <span>
              {c.consent} <Link href="/agb" className="underline">{c.terms}</Link>.
            </span>
          </label>
          <button className="btn btn-primary mt-6">{c.pay}</button>
          <p className="mt-2 text-xs text-muted">{c.payInfo}</p>
        </form>
      )}

      <section className="mt-12">
        <h2 className="text-xl font-bold">{c.history}</h2>
        <div className="card mt-4 divide-y divide-line">
          {(ledger ?? []).length === 0 && <div className="p-4 text-sm text-muted">{c.noHistory}</div>}
          {(ledger ?? []).map((l) => (
            <div key={l.id} className="flex items-center justify-between p-4 text-sm">
              <span>{c.reasons[l.reason] ?? l.reason} <span className="text-muted">· {dateFmt(l.created_at, L)}</span></span>
              <b className={l.delta > 0 ? "text-ok" : "text-muted"}>{l.delta > 0 ? "+" : ""}{l.delta}</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
