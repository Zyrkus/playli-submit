import "server-only";
import { cookies, headers } from "next/headers";
import { DICTS, LANGS, type Lang } from "./dict";

/** Sprache: gewählter Cookie > Browser-Sprache > Deutsch. */
export async function getLang(): Promise<Lang> {
  const c = (await cookies()).get("lang")?.value;
  if (c && (LANGS as readonly string[]).includes(c)) return c as Lang;
  const accept = (await headers()).get("accept-language") ?? "";
  const first = accept.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  if (first && first !== "de" && accept.length > 0) return "en";
  return "de";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: DICTS[lang] };
}
