import type { Status, Tier } from "@/lib/types";
import { tf, type Dict } from "@/lib/i18n/dict";

const STATUS_CLS: Record<Status, string> = {
  pending: "bg-warn/15 text-warn",
  accepted: "bg-ok/15 text-ok",
  declined: "bg-bad/15 text-bad",
  expired: "bg-surface-2 text-muted",
};

export function StatusBadge({ status, labels }: { status: Status; labels: Dict["status"] }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLS[status]}`}>{labels[status]}</span>;
}

export function TierBadge({ tier }: { tier: Tier }) {
  return tier === "premium" ? (
    <span className="rounded-full bg-gradient-to-r from-accent to-accent-2 px-2.5 py-0.5 text-xs font-semibold text-white">Premium</span>
  ) : (
    <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-muted">Free</span>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="label">{label}</div>
      <div className="mt-1 text-3xl font-black">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** Mini-Verlaufslinie ohne Bibliothek. */
export function Sparkline({ values, width = 120, height = 32 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => `${(i / (values.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`)
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={pts} fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export const dateFmt = (iso: string | null | undefined, locale = "de-DE") =>
  iso ? new Date(iso).toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" }) : "–";

export function timeLeft(iso: string | null, t: Dict["time"]) {
  if (!iso) return "";
  const h = Math.round((new Date(iso).getTime() - Date.now()) / 36e5);
  if (h <= 0) return t.overdue;
  return h < 48 ? tf(t.hours, { n: h }) : tf(t.days, { n: Math.round(h / 24) });
}
