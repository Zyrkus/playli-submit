import { CREDIT_PACKS } from "@/lib/config";

/** Annahmen für die Worst-Case-Rechnung (teuerste übliche Zahlungsart). */
export const VAT = 1.19;
export const WORST_FEE = { pct: 0.0299, fixedCents: 39 }; // Klarna/PayPal-Niveau; Karte ist günstiger (1,5 % + 25 ct)
export const MIN_MARGIN_CENTS = 10;

/**
 * Was Playli pro Credit im schlechtesten Fall behält:
 * günstigstes Paket, teuerste Zahlungsart, Top-Kurator, Empfehlungsprovision.
 */
export function worstMarginCents(cfg: { top_curator_cents_per_credit: number; curator_cents_per_credit: number; referral_pct: number }) {
  const curator = Math.max(cfg.top_curator_cents_per_credit, cfg.curator_cents_per_credit);
  return Math.min(
    ...CREDIT_PACKS.map((p) => {
      const net = p.cents / VAT / p.credits;
      const fee = (p.cents * WORST_FEE.pct + WORST_FEE.fixedCents) / p.credits;
      return net - fee - curator - net * (cfg.referral_pct / 100);
    }),
  );
}
