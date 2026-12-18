"use client";

import { useState } from "react";
import { tf } from "@/lib/i18n/dict";

type Texts = { calcTitle: string; calcReviews: string; calcCredits: string; calcResult: string; calcTop: string };

export function Calculator({ t, creditValue, share, topShare, locale }: { t: Texts; creditValue: number; share: number; topShare: number; locale: string }) {
  const [reviews, setReviews] = useState(15);
  const [credits, setCredits] = useState(2);
  const perMonth = (pct: number) => Math.round(reviews * (52 / 12) * credits * creditValue * (pct / 100));
  const fmt = (c: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(c / 100);

  return (
    <div className="card p-6">
      <h2 className="text-xl font-bold">{t.calcTitle}</h2>
      <label className="mt-5 block">
        <span className="flex justify-between text-sm"><span className="text-muted">{t.calcReviews}</span><b>{reviews}</b></span>
        <input type="range" min={1} max={60} value={reviews} onChange={(e) => setReviews(Number(e.target.value))} className="mt-2 w-full accent-[#23addc]" />
      </label>
      <label className="mt-4 block">
        <span className="flex justify-between text-sm"><span className="text-muted">{t.calcCredits}</span><b>{credits}</b></span>
        <input type="range" min={1} max={10} value={credits} onChange={(e) => setCredits(Number(e.target.value))} className="mt-2 w-full accent-[#23addc]" />
      </label>
      <div className="mt-6 text-3xl font-black text-accent">{tf(t.calcResult, { amount: fmt(perMonth(share)) })}</div>
      <div className="mt-1 text-sm text-muted">{tf(t.calcTop, { amount: fmt(perMonth(topShare)) })}</div>
    </div>
  );
}
