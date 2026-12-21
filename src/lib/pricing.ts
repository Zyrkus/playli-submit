/**
 * Richtwert für den Credit-Preis einer Playlist nach Reichweite.
 * Größere Listen bedeuten mehr Prüfaufwand und mehr Wirkung (Vorbild: gestaffelte Preise bei SubmitLink, 2–5 $).
 * Nur eine Empfehlung: Kuratoren stellen den Preis weiter selbst ein (1–10).
 */
export function suggestedCredits(followers: number | null | undefined): number | null {
  if (followers == null) return null;
  if (followers < 1500) return 1;
  if (followers < 8000) return 2;
  if (followers < 30000) return 3;
  return 4;
}
