"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { dbError } from "@/lib/i18n/dict";
import { notifyAdmin, escapeHtml } from "@/lib/email";
import { SITE } from "@/lib/config";

export type ApplyState = { error?: string; ok?: boolean };

export async function apply(_: ApplyState, form: FormData): Promise<ApplyState> {
  const { t } = await getT();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: t.apply.errName };
  if (form.get("gsa") !== "on") return { error: t.apply.errGsa };
  const supabase = await createClient();
  const { error } = await supabase.rpc("apply_as_curator", {
    p_name: name.slice(0, 80),
    p_bio: String(form.get("bio") ?? "").slice(0, 1000),
    p_website: String(form.get("website") ?? "").slice(0, 200),
  });
  if (error) return { error: dbError(t, error.message) };
  await notifyAdmin(
    "Neue Kuratoren-Bewerbung",
    `<p><b>${escapeHtml(name)}</b> möchte Kurator werden.</p>
     ${form.get("bio") ? `<p style="padding:12px;background:#f4f4f5;border-radius:8px">${escapeHtml(String(form.get("bio")).slice(0, 1000))}</p>` : ""}
     <p><a href="${SITE.url}/admin">Im Admin-Bereich ansehen</a></p>`,
  ).catch(() => false);
  revalidatePath("/curator/apply");
  return { ok: true };
}
