"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mailLayout, sendMail } from "@/lib/email";
import { SITE } from "@/lib/config";
import { LANGS, tf, type Lang } from "@/lib/i18n/dict";
import { longDate } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/account");
  return { supabase, user: data.user };
}

/** Freitext säubern: trimmen, kürzen, leer → null. */
const clean = (v: FormDataEntryValue | null, max = 120) => String(v ?? "").trim().slice(0, max) || null;

/** Instagram: @handle, Handle oder Profil-URL → reiner Handle ohne @. */
function instagramHandle(v: FormDataEntryValue | null) {
  let s = String(v ?? "").trim();
  if (!s) return null;
  const m = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@+/, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
  return s || null;
}

/** Spotify-Artist-Link normalisieren; ungültig → undefined, leer → null. */
function spotifyArtist(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const m = s.match(/(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?artist\/|spotify:artist:)([A-Za-z0-9]{22})/);
  return m ? `https://open.spotify.com/artist/${m[1]}` : undefined;
}

export async function saveAccountProfile(form: FormData) {
  const { supabase, user } = await currentUser();
  const spotify = spotifyArtist(form.get("spotify_artist_url"));
  if (spotify === undefined) redirect("/account?fehler=spotify#profil");

  const langRaw = String(form.get("lang") ?? "");
  const lang = (LANGS as readonly string[]).includes(langRaw) ? (langRaw as Lang) : undefined;

  await supabase
    .from("profiles")
    .update({
      display_name: clean(form.get("display_name"), 60),
      artist_name: clean(form.get("artist_name")),
      spotify_artist_url: spotify,
      instagram: instagramHandle(form.get("instagram")),
      ...(lang ? { lang } : {}),
    })
    .eq("id", user.id);

  if (lang) (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  redirect("/account?ok=profil#profil");
}

export async function changeEmail(form: FormData) {
  const { supabase, user } = await currentUser();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) redirect("/account?fehler=email#email");
  if (email === (user.email ?? "").toLowerCase()) redirect("/account?fehler=gleich#email");

  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${SITE.url}/auth/callback?next=${encodeURIComponent("/account?ok=email")}` },
  );
  if (error) redirect("/account?fehler=emailfail#email");
  redirect("/account?ok=emailsent#email");
}

export async function deleteAccount(form: FormData) {
  const { supabase, user } = await currentUser();
  const { lang, t } = await getT();
  const word = String(form.get("confirm") ?? "").trim().toUpperCase();
  if (word !== t.account.deleteWord) redirect("/account?fehler=wort#loeschen");

  const { data: until, error } = await supabase.rpc("request_account_deletion");
  if (error) redirect(`/account?fehler=${error.message === "delete_role" ? "rolle" : "loeschen"}#loeschen`);

  const date = longDate(String(until), lang);
  const a = t.account;
  await sendMail(
    user.email,
    a.mailSubject,
    mailLayout(`<p>${a.mailHello}</p><p>${tf(a.mailBody, { date })}</p>
      <p><a href="${SITE.url}/login?next=/account" style="display:inline-block;background:#23addc;color:#04161f;text-decoration:none;font-weight:700;padding:10px 20px;border-radius:999px">${a.mailCta}</a></p>`),
  );

  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect(`/account-deleted?bis=${encodeURIComponent(String(until))}`);
}

export async function restoreAccount() {
  const { supabase } = await currentUser();
  await supabase.rpc("restore_account");
  revalidatePath("/", "layout");
  redirect("/account?ok=wiederhergestellt");
}
