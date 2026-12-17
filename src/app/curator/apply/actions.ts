"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ApplyState = { error?: string; ok?: boolean };

export async function apply(_: ApplyState, form: FormData): Promise<ApplyState> {
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Bitte Namen angeben." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("apply_as_curator", {
    p_name: name.slice(0, 80),
    p_bio: String(form.get("bio") ?? "").slice(0, 1000),
    p_website: String(form.get("website") ?? "").slice(0, 200),
  });
  if (error) return { error: error.message };
  revalidatePath("/curator/apply");
  return { ok: true };
}
