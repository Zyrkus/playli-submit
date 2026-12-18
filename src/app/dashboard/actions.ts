"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Artist bewertet das Feedback eines Kurators (fließt in dessen Qualitätswert ein). */
export async function rateFeedback(id: string, rating: 1 | -1) {
  if (rating !== 1 && rating !== -1) return;
  const supabase = await createClient();
  await supabase.rpc("rate_feedback", { p_submission: id, p_rating: rating });
  revalidatePath("/dashboard");
}
