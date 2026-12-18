"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncPlaylists } from "@/lib/playlist-sync";
import { mailLayout, sendMail, escapeHtml } from "@/lib/email";
import { SITE, euro } from "@/lib/config";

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
      curator_share_pct: n("curator_share_pct", 0, 100),
      top_curator_share_pct: n("top_curator_share_pct", 0, 100),
      credit_value_cents: n("credit_value_cents", 1, 1000),
      payout_min_cents: n("payout_min_cents", 0, 100000),
      referral_pct: n("referral_pct", 0, 50),
      referral_months: n("referral_months", 0, 60),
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

export async function approvePlaylist(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id"));
  if (form.get("approve") === "1") {
    await supabase.rpc("admin_approve_playlist", { p_playlist: id, p_approved: true });
  } else {
    await createAdminClient().from("playlists").delete().eq("id", id).eq("approved", false);
  }
  revalidatePath("/admin");
  revalidatePath("/", "layout");
}

export async function decidePayout(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(form.get("id"));
  const paid = form.get("paid") === "1";
  const note = String(form.get("note") ?? "").slice(0, 300);
  const { error } = await supabase.rpc("admin_decide_payout", { p_id: id, p_paid: paid, p_note: note });
  if (!error) {
    // Kurator per Mail informieren
    const db = createAdminClient();
    const { data: req } = await db.from("payout_requests").select("amount_cents, curators(owner_id)").eq("id", id)
      .single<{ amount_cents: number; curators: { owner_id: string | null } | null }>();
    const ownerId = req?.curators?.owner_id;
    if (req && ownerId) {
      const { data: owner } = await db.from("profiles").select("email").eq("id", ownerId).single();
      const amount = euro(req.amount_cents);
      await sendMail(
        owner?.email,
        paid ? `Deine Auszahlung über ${amount} ist unterwegs` : "Deine Auszahlung wurde zurückgebucht",
        mailLayout(paid
          ? `<p>Wir haben deine Auszahlung über <b>${amount}</b> überwiesen. Danke fürs Kuratieren!</p>`
          : `<p>Deine Auszahlung über <b>${amount}</b> konnte nicht ausgeführt werden und ist wieder in deinem Guthaben.</p>${note ? `<p style="padding:12px;background:#f4f4f5;border-radius:8px">${escapeHtml(note)}</p>` : ""}`)
          + `<p><a href="${SITE.url}/curator/earnings">Zum Verdienst-Bereich</a></p>`,
      ).catch(() => false);
    }
  }
  revalidatePath("/admin");
}
