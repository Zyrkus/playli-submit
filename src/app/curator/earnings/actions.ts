"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/email";
import { SITE } from "@/lib/config";

const back = (q: string) => redirect(`/curator/earnings?${q}`);

export async function savePayoutDetails(form: FormData) {
  const supabase = await createClient();
  const method = String(form.get("method") ?? "");
  const iban = String(form.get("iban") ?? "").replace(/\s+/g, "").toUpperCase();
  const { error } = await supabase.rpc("save_payout_details", {
    p_method: method,
    p_paypal: String(form.get("paypal") ?? "").trim() || null,
    p_iban: iban || null,
    p_holder: String(form.get("holder") ?? "").trim().slice(0, 120) || null,
    p_vat: String(form.get("vat") ?? "").trim().slice(0, 40) || null,
  });
  if (error) back(`fehler=${encodeURIComponent(error.message)}#auszahlung`);
  revalidatePath("/curator/earnings");
  back("ok=daten#auszahlung");
}

export async function requestPayout() {
  const supabase = await createClient();
  const { data: amount, error } = await supabase.rpc("request_payout");
  if (error) back(`fehler=${encodeURIComponent(error.message)}#auszahlung`);
  await notifyAdmin(
    "Neue Auszahlungsanfrage",
    `<p>Ein Kurator hat eine Auszahlung über <b>${(Number(amount) / 100).toFixed(2).replace(".", ",")} €</b> angefordert.</p>
     <p><a href="${SITE.url}/admin#auszahlungen">Im Admin-Bereich ansehen</a></p>`,
  ).catch(() => {});
  revalidatePath("/curator/earnings");
  back("ok=angefordert#auszahlung");
}

