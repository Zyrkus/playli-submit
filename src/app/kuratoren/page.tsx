import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getSession } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { LOCALE, tf } from "@/lib/i18n/dict";
import { euro } from "@/lib/config";
import { Calculator } from "./Calculator";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.forCurators, description: t.forCur.lead };
}

const DEFAULTS = {
  curator_cents_per_credit: 45, top_curator_cents_per_credit: 50,
  payout_min_cents: 1000, referral_pct: 5, referral_months: 12, min_feedback_chars: 20,
};

export default async function ForCurators() {
  const { lang, t } = await getT();
  const f = t.forCur;
  const locale = LOCALE[lang];
  let cfg = DEFAULTS;
  if (supabaseConfigured) {
    const supabase = await createClient();
    const { data } = await supabase.from("settings")
      .select("curator_cents_per_credit, top_curator_cents_per_credit, payout_min_cents, referral_pct, referral_months, min_feedback_chars").single();
    if (data) cfg = data;
  }
  const loggedIn = supabaseConfigured ? !!(await getSession()).user : false;
  const applyHref = loggedIn ? "/curator/apply" : "/login?next=/curator/apply";
  const vars = {
    base: euro(cfg.curator_cents_per_credit, locale), top: euro(cfg.top_curator_cents_per_credit, locale), ref: cfg.referral_pct,
    months: cfg.referral_months, min: euro(cfg.payout_min_cents, locale), chars: cfg.min_feedback_chars,
  };

  return (
    <div className="py-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="label">{f.kicker} · {f.gsa}</p>
          <h1 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">{f.h1}</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">{f.lead}</p>
          <Link href={applyHref} className="btn btn-primary mt-8">{loggedIn ? f.cta : f.ctaLogin}</Link>
        </div>
        <Calculator
          t={f}
          cents={cfg.curator_cents_per_credit}
          topCents={cfg.top_curator_cents_per_credit}
          locale={locale}
        />
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {f.points.map(([title, text]) => (
          <div key={title} className="card p-6">
            <h3 className="font-bold">{tf(title, vars)}</h3>
            <p className="mt-2 text-sm text-muted">{tf(text, vars)}</p>
          </div>
        ))}
      </section>

      <section className="card mt-16 p-8">
        <h2 className="text-2xl font-bold">{f.rulesTitle}</h2>
        <ul className="mt-4 space-y-3 text-muted">
          {f.rules.map((r) => <li key={r}>✓ {tf(r, vars)}</li>)}
        </ul>
        <Link href={applyHref} className="btn btn-primary mt-8">{loggedIn ? f.cta : f.ctaLogin}</Link>
      </section>
    </div>
  );
}
