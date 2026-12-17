"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/config";

export type LoginState = { step: "email" | "code"; email?: string; error?: string; next: string };

const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

export async function sendLink(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(String(form.get("next") ?? "/dashboard"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { step: "email", error: "Bitte gültige E-Mail eingeben.", next };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${SITE.url}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { step: "email", error: "Senden fehlgeschlagen. Bitte gleich nochmal versuchen.", next };
  return { step: "code", email, next };
}

export async function verifyCode(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "");
  const next = safeNext(String(form.get("next") ?? "/dashboard"));
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  const state: LoginState = { step: "code", email, next };
  if (!email || !/^\d{6,10}$/.test(token)) return { ...state, error: "Bitte den Code aus der E-Mail eingeben." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { ...state, error: "Code ungültig oder abgelaufen." };
  redirect(next);
}
