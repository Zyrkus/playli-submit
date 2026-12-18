"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncPlaylists } from "@/lib/playlist-sync";

export async function approveCurator(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.rpc("admin_approve_curator", { p_curator: String(form.get("id")), p_approved: form.get("approve") === "1" });
  revalidatePath("/admin");
}

export async function grantCredits(form: FormData) {
  const { supabase } = await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const amount = Math.trunc(Number(form.get("amount") ?? 0));
  if (!email || !amount) return;
  const { data: p } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!p) return;
  await supabase.rpc("admin_grant_credits", { p_user: p.id, p_amount: amount });
  revalidatePath("/admin");
}

export async function saveSettings(form: FormData) {
  const { supabase } = await requireAdmin();
  const n = (k: string, min: number, max: number) => Math.min(max, Math.max(min, Math.trunc(Number(form.get(k)) || min)));
  await supabase
    .from("settings")
    .update({
      free_per_week: n("free_per_week", 0, 50),
      premium_response_hours: n("premium_response_hours", 12, 336),
      min_feedback_chars: n("min_feedback_chars", 0, 300),
    })
    .eq("id", true);
  revalidatePath("/admin");
}

export async function syncAllPlaylists() {
  await requireAdmin();
  const r = await syncPlaylists(createAdminClient());
  revalidatePath("/", "layout");
  redirect(`/admin?sync=${r.updated}-${r.total}`);
}
