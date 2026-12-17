export const fmt = (n: number | null | undefined) =>
  n == null ? "–" : new Intl.NumberFormat("de-DE", { notation: n >= 10000 ? "compact" : "standard" }).format(n);

/** ISO-Zeitpunkt relativ zu jetzt (negativ = Vergangenheit). Außerhalb von Komponenten wegen React-Purity-Regel. */
export const isoFromNow = (hours: number) => new Date(Date.now() + hours * 36e5).toISOString();
