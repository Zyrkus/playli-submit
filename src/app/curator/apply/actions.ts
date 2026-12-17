"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { dbError } from "@/lib/i18n/dict";

export type ApplyState = { error?: string; ok?: boolean };

export async function apply(_: ApplyState, form: FormData): Promise<ApplyState> {
  const { t } = await getT();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: t.apply.errName };
  const supabase = await createClient();
  const { error } = await supabase.rpc("apply_as_curator", {
    p_name: name.slice(0, 80),
    p_bio: String(form.get("bio") ?? "").slice(0, 1000),
    p_website: String(form.get("website") ?? "").slice(0, 200),
  });
  if (error) return { error: dbError(t, error.message) };
  revalidatePath("/curator/apply");
  return { ok: true };
}
