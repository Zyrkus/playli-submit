"use server";

import { redirect } from "next/navigation";
import { attributeReferral } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

export type LoginState = { step: "email" | "code"; email?: string; error?: string; next: string };

const safeNext = (n: string) => (n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

export async function sendLink(_: LoginState, form: FormData): Promise<LoginState> {
  const { t } = await getT();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(String(form.get("next") ?? "/dashboard"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { step: "email", error: t.login.errEmail, next };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${SITE.url}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { step: "email", error: t.login.errSend, next };
  return { step: "code", email, next };
}

export async function verifyCode(_: LoginState, form: FormData): Promise<LoginState> {
  const { t } = await getT();
  const email = String(form.get("email") ?? "");
  const next = safeNext(String(form.get("next") ?? "/dashboard"));
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  const state: LoginState = { step: "code", email, next };
  if (!email || !/^\d{6,10}$/.test(token)) return { ...state, error: t.login.errCodeMissing };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { ...state, error: t.login.errCode };
  if (data.user) await attributeReferral(data.user.id);
  redirect(next);
}
