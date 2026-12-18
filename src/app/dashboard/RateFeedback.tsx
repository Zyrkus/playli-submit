"use client";

import { useState, useTransition } from "react";
import { rateFeedback } from "./actions";

export function RateFeedback({ id, rating, t }: { id: string; rating: number | null; t: { q: string; up: string; down: string; thanks: string } }) {
  const [value, setValue] = useState<number | null>(rating);
  const [pending, start] = useTransition();
  const rate = (v: 1 | -1) => start(async () => { setValue(v); await rateFeedback(id, v); });
  return (
    <div className="mt-2 flex items-center gap-2 text-xs text-muted">
      <span>{value == null ? t.q : t.thanks}</span>
      {([1, -1] as const).map((v) => (
        <button
          key={v}
          type="button"
          disabled={pending}
          onClick={() => rate(v)}
          aria-pressed={value === v}
          title={v === 1 ? t.up : t.down}
          className={`rounded-full border px-2 py-0.5 transition ${value === v ? "border-accent bg-accent/15 text-ink" : "border-line hover:bg-surface-2"}`}
        >
          {v === 1 ? "👍" : "👎"}
        </button>
      ))}
    </div>
  );
}
