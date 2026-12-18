export type CuratorStats = {
  curator_id: string;
  premium_total: number;
  premium_answered: number;
  decided_total: number;
  accepted_total: number;
  avg_response_hours: number | null;
  rating_up: number;
  rating_down: number;
};

/** Kennzahlen in Prozent (null = noch keine Daten). */
export function statRates(s: CuratorStats | null | undefined) {
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);
  return {
    responseRate: s ? pct(s.premium_answered, s.premium_total) : null,
    acceptRate: s ? pct(s.accepted_total, s.decided_total) : null,
    ratingRate: s ? pct(s.rating_up, s.rating_up + s.rating_down) : null,
    reviews: s?.decided_total ?? 0,
    avgHours: s?.avg_response_hours ?? null,
  };
}

/** Gleiche Regel wie is_top_curator() in der Datenbank. */
export function isTop(s: CuratorStats | null | undefined) {
  if (!s || s.premium_total < 20) return false;
  if (s.premium_answered / s.premium_total < 0.95) return false;
  const r = s.rating_up + s.rating_down;
  return r === 0 || s.rating_up / r >= 0.9;
}
