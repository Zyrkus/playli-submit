import Link from "next/link";
import type { Metadata } from "next";
import { requireCurator } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getT } from "@/lib/i18n/server";
import { LOCALE, dbError, tf } from "@/lib/i18n/dict";
import { SITE, euro } from "@/lib/config";
import { Stat, dateFmt } from "@/components/ui";
import { isoFromNow } from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { isTop, statRates, type CuratorStats } from "@/lib/curator-stats";
import { requestPayout, savePayoutDetails } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.earnings };
}

type Earning = { id: string; kind: keyof typeof KINDS; amount_cents: number; note: string | null; created_at: string; available_at: string };
type Payout = { id: string; amount_cents: number; status: "requested" | "paid" | "rejected"; created_at: string; note: string | null };
const KINDS = { review: 1, referral: 1, payout: 1, payout_return: 1, adjust: 1 };

function Notice({ kind, children }: { kind: "ok" | "bad"; children: React.ReactNode }) {
  const cls = kind === "ok" ? "border-ok/40 bg-ok/10" : "border-bad/40 bg-bad/10 text-bad";
  return <div className={`rounded-xl border p-3 text-sm ${cls}`}>{children}</div>;
}

export default async function EarningsPage({ searchParams }: PageProps<"/curator/earnings">) {
  const sp = await searchParams;
  const { lang, t } = await getT();
  const e = t.earn;
  const locale = LOCALE[lang];
  const money = (c: number) => euro(c, locale);
  const { supabase, user, curators } = await requireCurator();
  const cur = curators.find((c) => !c.is_playli && c.owner_id === user.id);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-black">{e.title}</h1>
        <p className="mt-2 max-w-2xl text-muted">{e.lead}</p>
      </div>
      <Link href="/curator" className="btn btn-ghost">← {t.cur.title}</Link>
    </div>
  );

  if (!cur) {
    return (
      <div className="py-12">
        {header}
        <div className="card mt-8 p-6 text-muted">{e.playliNote}</div>
      </div>
    );
  }

  const [{ data: cfg }, { data: earnings }, { data: payouts }, { data: details }, { data: stats }, { data: full }, { count: pendingPl }] =
    await Promise.all([
      supabase.from("settings").select("curator_cents_per_credit, top_curator_cents_per_credit, payout_min_cents, referral_pct, referral_months, hold_days").single(),
      supabase.from("curator_earnings").select("id, kind, amount_cents, note, created_at, available_at").eq("curator_id", cur.id).order("created_at", { ascending: false }).limit(200).returns<Earning[]>(),
      supabase.from("payout_requests").select("id, amount_cents, status, created_at, note").eq("curator_id", cur.id).order("created_at", { ascending: false }).limit(20).returns<Payout[]>(),
      supabase.rpc("my_payout_details").maybeSingle<{ payout_method: string | null; payout_paypal: string | null; payout_iban: string | null; payout_holder: string | null; vat_id: string | null }>(),
      supabase.from("curator_stats").select("*").eq("curator_id", cur.id).maybeSingle<CuratorStats>(),
      supabase.from("curators").select("slug").eq("id", cur.id).single(),
      supabase.from("playlists").select("id", { count: "exact", head: true }).eq("curator_id", cur.id).eq("approved", false),
    ]);

  // Geworbene Artists zählen (Profile anderer Nutzer sind per RLS gesperrt → serverseitig)
  const { count: referredCount } = await createAdminClient()
    .from("profiles").select("id", { count: "exact", head: true }).eq("referred_by", cur.id);

  const list = earnings ?? [];
  const nowIso = isoFromNow(0);
  const isAvailable = (x: Earning) => x.amount_cents < 0 || x.available_at <= nowIso;
  const balance = list.filter(isAvailable).reduce((s, x) => s + x.amount_cents, 0);
  const onHold = list.filter((x) => !isAvailable(x)).reduce((s, x) => s + x.amount_cents, 0);
  const earned = list.filter((x) => x.kind === "review" || x.kind === "referral" || x.kind === "adjust").reduce((s, x) => s + x.amount_cents, 0);
  const referralSum = list.filter((x) => x.kind === "referral").reduce((s, x) => s + x.amount_cents, 0);
  const base = cfg?.curator_cents_per_credit ?? 45;
  const topCents = cfg?.top_curator_cents_per_credit ?? 50;
  const min = cfg?.payout_min_cents ?? 1000;
  const top = isTop(stats);
  const perCredit = top ? topCents : base;
  const rates = statRates(stats);
  const open = (payouts ?? []).find((p) => p.status === "requested");
  const refLink = `${SITE.url}/c/${full?.slug ?? ""}`;
  const ok = typeof sp.ok === "string" ? sp.ok : "";
  const err = typeof sp.fehler === "string" ? sp.fehler : "";
  const method = details?.payout_method ?? "paypal";

  const progress = [
    { label: e.topReviews, value: `${stats?.premium_total ?? 0} / 20`, done: (stats?.premium_total ?? 0) >= 20 },
    { label: e.topOnTime, value: rates.responseRate == null ? "–" : `${rates.responseRate} % / 95 %`, done: (rates.responseRate ?? 0) >= 95 },
    { label: e.topRating, value: rates.ratingRate == null ? "–" : `${rates.ratingRate} % / 90 %`, done: rates.ratingRate == null || rates.ratingRate >= 90 },
  ];

  return (
    <div className="py-12">
      {header}

      {(pendingPl ?? 0) > 0 && <div className="mt-6"><Notice kind="ok">{tf(e.pendingPlaylists, { n: pendingPl ?? 0 })}</Notice></div>}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label={e.balance} value={money(balance)} hint={onHold > 0 ? tf(e.onHold, { amount: money(onHold), days: cfg?.hold_days ?? 14 }) : undefined} />
        <Stat label={e.earnedTotal} value={money(earned)} />
        <Stat
          label={e.share}
          value={<span>{money(perCredit)}{top && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 align-middle text-xs font-semibold text-accent-ink">{e.topBadge}</span>}</span>}
          hint={e.shareHint}
        />
      </div>

      {/* Top-Kurator */}
      <section className="card mt-6 p-6">
        <h2 className="text-lg font-bold">{top ? tf(e.topReached, { top: money(topCents) }) : tf(e.topTitle, { top: money(topCents), base: money(base) })}</h2>
        {!top && <p className="mt-1 text-sm text-muted">{e.topLead}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {progress.map((p) => (
            <div key={p.label} className={`rounded-xl border p-3 ${p.done ? "border-accent/50 bg-accent/10" : "border-line"}`}>
              <div className="label">{p.label}</div>
              <div className="mt-1 font-bold">{p.done ? "✓ " : ""}{p.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Empfehlungslink */}
      <section className="card mt-6 p-6">
        <h2 className="text-lg font-bold">{e.referral}</h2>
        <p className="mt-1 text-sm text-muted">{tf(e.referralLead, { pct: cfg?.referral_pct ?? 5, months: cfg?.referral_months ?? 12 })}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input readOnly value={refLink} className="input flex-1 font-mono text-sm" aria-label={e.referral} />
          <CopyButton text={refLink} label={e.copy} done={e.copied} />
        </div>
        <div className="mt-4 flex flex-wrap gap-6 text-sm">
          <span><span className="text-muted">{e.referred}:</span> <b>{referredCount ?? 0}</b></span>
          <span><span className="text-muted">{e.referralEarned}:</span> <b>{money(referralSum)}</b></span>
          <Link href={`/c/${full?.slug ?? ""}`} className="text-accent hover:underline">{e.profileLink} →</Link>
        </div>
      </section>

      {/* Auszahlung */}
      <section id="auszahlung" className="card mt-6 scroll-mt-24 p-6">
        <h2 className="text-lg font-bold">{e.payout}</h2>
        <p className="mt-1 text-sm text-muted">{tf(e.payoutLead, { min: money(min) })}</p>
        <div className="mt-4 space-y-3">
          {ok === "angefordert" && <Notice kind="ok">{e.requested}</Notice>}
          {ok === "daten" && <Notice kind="ok">{e.detailsSaved}</Notice>}
          {err && <Notice kind="bad">{dbError(t, err)}</Notice>}
          {open && <Notice kind="ok">{tf(e.openRequest, { amount: money(open.amount_cents), date: dateFmt(open.created_at, locale) })}</Notice>}
        </div>
        {!open && (
          balance >= Math.max(min, 1) ? (
            <form action={requestPayout} className="mt-4">
              <button className="btn btn-primary" disabled={!details?.payout_method}>{tf(e.requestBtn, { amount: money(balance) })}</button>
            </form>
          ) : (
            <p className="mt-4 text-sm">{tf(e.belowMin, { amount: money(Math.max(min - balance, 0)) })}</p>
          )
        )}

        <form action={savePayoutDetails} className="mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
          <h3 className="font-semibold sm:col-span-2">{e.details}</h3>
          <fieldset className="sm:col-span-2">
            <legend className="label">{e.method}</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {(["paypal", "iban"] as const).map((m) => (
                <label key={m} className="chip cursor-pointer has-[:checked]:!border-accent has-[:checked]:!bg-accent/15">
                  <input type="radio" name="method" value={m} defaultChecked={method === m} className="sr-only" />
                  {m === "paypal" ? e.paypal : e.iban}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="label">{e.paypalEmail}</span>
            <input name="paypal" type="email" defaultValue={details?.payout_paypal ?? ""} className="input mt-1" />
          </label>
          <label className="block">
            <span className="label">{e.ibanLabel}</span>
            <input name="iban" defaultValue={details?.payout_iban ?? ""} autoComplete="off" className="input mt-1 font-mono" placeholder="DE00 0000 0000 0000 0000 00" />
          </label>
          <label className="block">
            <span className="label">{e.holder}</span>
            <input name="holder" defaultValue={details?.payout_holder ?? ""} className="input mt-1" />
          </label>
          <label className="block">
            <span className="label">{e.vat}</span>
            <input name="vat" defaultValue={details?.vat_id ?? ""} className="input mt-1" />
          </label>
          <p className="text-xs text-muted sm:col-span-2">{e.taxNote}</p>
          <div className="sm:col-span-2"><button className="btn btn-ghost">{e.saveDetails}</button></div>
        </form>
      </section>

      {/* Verlauf */}
      <section className="mt-6">
        <h2 className="text-lg font-bold">{e.history}</h2>
        {list.length === 0 ? (
          <div className="card mt-3 p-6 text-sm text-muted">{e.empty}</div>
        ) : (
          <div className="card mt-3 divide-y divide-line">
            {list.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                <div>
                  <div className="font-semibold">{e.kinds[x.kind]}</div>
                  <div className="text-xs text-muted">
                    {dateFmt(x.created_at, locale)}{x.note ? ` · ${x.note}` : ""}
                    {!isAvailable(x) && ` · ${tf(e.availableFrom, { date: dateFmt(x.available_at, locale) })}`}
                  </div>
                </div>
                <div className={`font-bold ${x.amount_cents < 0 ? "text-muted" : "text-ok"}`}>
                  {x.amount_cents > 0 ? "+" : ""}{money(x.amount_cents)}
                </div>
              </div>
            ))}
          </div>
        )}
        {(payouts ?? []).length > 0 && (
          <div className="card mt-3 divide-y divide-line">
            {(payouts ?? []).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                <div>
                  <div className="font-semibold">{e.payout} · {e.payoutStatus[p.status]}</div>
                  <div className="text-xs text-muted">{dateFmt(p.created_at, locale)}{p.note ? ` · ${p.note}` : ""}</div>
                </div>
                <div className="font-bold">{money(p.amount_cents)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
