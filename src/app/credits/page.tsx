import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { CREDIT_PACKS, euro } from "@/lib/config";
import { stripeConfigured } from "@/lib/stripe";
import { dateDE } from "@/components/ui";
import { buyPack } from "./actions";

export const metadata: Metadata = { title: "Credits" };

const REASON: Record<string, string> = { purchase: "Kauf", submission: "Einreichung", refund: "Erstattung", admin: "Gutschrift" };

export default async function CreditsPage({ searchParams }: PageProps<"/credits">) {
  const sp = await searchParams;
  const { supabase, profile } = await requireUser("/credits");
  const { data: ledger } = await supabase
    .from("credit_ledger").select("id, delta, reason, created_at, amount_cents")
    .order("created_at", { ascending: false }).limit(30);

  return (
    <div className="py-12">
      <h1 className="text-3xl font-black">Credits</h1>
      <p className="mt-2 text-muted">
        Du hast <b className="text-ink">{profile.credits} Credits</b>. 1 Credit = 1 Premium-Einreichung bei einer Playlist
        (manche Listen kosten mehr). Credits verfallen nicht.
      </p>

      {sp.bezahlt && (
        <div className="mt-6 rounded-xl border border-ok/40 bg-ok/10 p-4 text-sm">
          ✓ Danke! Deine Credits werden in wenigen Sekunden gutgeschrieben. Seite neu laden, falls sie noch fehlen.
        </div>
      )}
      {sp.fehler === "zustimmung" && (
        <div className="mt-6 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm">Bitte bestätige den Hinweis zum Widerrufsrecht.</div>
      )}

      {!stripeConfigured() ? (
        <div className="card mt-8 p-6 text-muted">Der Kauf von Credits ist gleich verfügbar.</div>
      ) : (
        <form action={buyPack} className="mt-8">
          <div className="grid gap-4 md:grid-cols-3">
            {CREDIT_PACKS.map((p) => (
              <label key={p.id} className="card relative cursor-pointer p-6 has-[:checked]:border-accent has-[:checked]:bg-accent/10">
                {"highlight" in p && p.highlight && (
                  <span className="absolute right-4 top-4 rounded-full bg-gradient-to-r from-accent to-accent-2 px-2 py-0.5 text-xs font-semibold text-white">beliebt</span>
                )}
                <input type="radio" name="pack" value={p.id} defaultChecked={"highlight" in p && p.highlight} className="sr-only" />
                <div className="label">{p.label}</div>
                <div className="mt-2 text-4xl font-black">{p.credits}</div>
                <div className="text-sm text-muted">Credits</div>
                <div className="mt-4 text-xl font-bold">{euro(p.cents)}</div>
                <div className="text-xs text-muted">{euro(Math.round(p.cents / p.credits))} pro Credit · inkl. MwSt.</div>
              </label>
            ))}
          </div>
          <label className="mt-6 flex items-start gap-3 text-sm text-muted">
            <input type="checkbox" name="consent" required className="mt-1 size-4 accent-[#8b5cf6]" />
            <span>
              Ich verlange ausdrücklich, dass Playli vor Ablauf der Widerrufsfrist mit der Leistung beginnt, und weiß,
              dass mein Widerrufsrecht für bereits genutzte Credits erlischt. Es gelten die <Link href="/agb" className="underline">AGB</Link>.
            </span>
          </label>
          <button className="btn btn-primary mt-6">Weiter zur Zahlung</button>
          <p className="mt-2 text-xs text-muted">Sichere Zahlung über Stripe (Karte, PayPal, Klarna, SEPA u. a. – je nach Freischaltung).</p>
        </form>
      )}

      <section className="mt-12">
        <h2 className="text-xl font-bold">Verlauf</h2>
        <div className="card mt-4 divide-y divide-line">
          {(ledger ?? []).length === 0 && <div className="p-4 text-sm text-muted">Noch keine Buchungen.</div>}
          {(ledger ?? []).map((l) => (
            <div key={l.id} className="flex items-center justify-between p-4 text-sm">
              <span>{REASON[l.reason] ?? l.reason} <span className="text-muted">· {dateDE(l.created_at)}</span></span>
              <b className={l.delta > 0 ? "text-ok" : "text-muted"}>{l.delta > 0 ? "+" : ""}{l.delta}</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
