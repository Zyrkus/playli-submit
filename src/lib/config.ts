export const SITE = {
  name: "Playli Submit",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  mainSite: "https://playli.de",
  impressum: "https://playli.de/impressum",
  datenschutz: "https://playli.de/datenschutz",
  spotifyProfile: "https://open.spotify.com/user/7p09ge8ys60hmw6um28uc1t05",
};

/** Credit-Pakete. Preise in Cent, inkl. MwSt. */
export const CREDIT_PACKS = [
  { id: "starter", credits: 5, cents: 600, label: "Starter" },
  { id: "release", credits: 15, cents: 1500, label: "Release", highlight: true },
  { id: "kampagne", credits: 40, cents: 3600, label: "Kampagne" },
] as const;
export type CreditPackId = (typeof CREDIT_PACKS)[number]["id"];

/** Auswahl für Artists (Genres + Moods). Playlists tragen dieselben Tags. */
export const TAG_GROUPS: { label: string; tags: string[] }[] = [
  {
    label: "Rap & Hip-Hop",
    tags: ["deutschrap", "cloud rap", "emo rap", "street rap", "boom bap", "trap", "rage", "opium", "rave rap", "conscious", "underground", "hip-hop", "oldschool"],
  },
  {
    label: "Pop, Schlager & Party",
    tags: ["deutschpop", "pop", "schlager", "discofox", "ballermann", "malle", "apres ski", "party", "singer-songwriter", "country"],
  },
  {
    label: "Electronic",
    tags: ["techno", "hardtekk", "house", "deep house", "afro house", "dance"],
  },
  {
    label: "Chill & Instrumental",
    tags: ["lofi", "piano", "instrumental", "chill"],
  },
  {
    label: "Stimmung & Anlass",
    tags: ["newcomer", "melancholisch", "nachts", "energie", "gute laune", "sommer", "fokus", "lernen"],
  },
];
export const ALL_TAGS = TAG_GROUPS.flatMap((g) => g.tags);

export const euro = (cents: number, locale = "de-DE") =>
  new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(cents / 100);

/** Impressum-Angaben (§ 5 DDG). Leere Felder bitte ergänzen – sie werden bis dahin ausgeblendet. */
export const IMPRESSUM = {
  firma: "ZYRKUS GmbH",
  zusatz: "Playli ist ein Angebot der ZYRKUS GmbH.",
  strasse: "Greifswalder Str. 24",
  ort: "10405 Berlin",
  land: "Deutschland",
  geschaeftsfuehrer: "Ben Baumgarten",
  registergericht: "Amtsgericht Charlottenburg",
  hrb: "HRB 216791 B",
  ustId: "DE330259675",
  email: "info@zyrkus.com",
  telefon: "",
};
