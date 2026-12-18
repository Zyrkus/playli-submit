export const fmt = (n: number | null | undefined, locale = "de-DE") =>
  n == null ? "–" : new Intl.NumberFormat(locale, { notation: n >= 10000 ? "compact" : "standard" }).format(n);

/** ISO-Zeitpunkt relativ zu jetzt (negativ = Vergangenheit). Außerhalb von Komponenten wegen React-Purity-Regel. */
export const isoFromNow = (hours: number) => new Date(Date.now() + hours * 36e5).toISOString();

/** Langes Datum in der Zeitzone Berlin, z. B. „17. Januar 2027“. */
export function longDate(iso: string, lang: "de" | "en") {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(d);
}
