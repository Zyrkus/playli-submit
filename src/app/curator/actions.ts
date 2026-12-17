"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { decisionMail, sendMail } from "@/lib/email";

export type DecideState = { error?: string; done?: "accepted" | "declined" };

export async function decide(_: DecideState, form: FormData): Promise<DecideState> {
  const id = String(form.get("id"));
  const status = form.get("decision") === "accepted" ? "accepted" : "declined";
  const feedback = String(form.get("feedback") ?? "").slice(0, 1500);

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_submission", { p_id: id, p_status: status, p_feedback: feedback });
  if (error) return { error: error.message };

  const { data } = await supabase
    .from("submissions")
    .select("feedback, tracks(title), playlists(name), artist:profiles!artist_id(email)")
    .eq("id", id)
    .single<{ feedback: string | null; tracks: { title: string } | null; playlists: { name: string } | null; artist: { email: string | null } | null }>();
  if (data) {
    await sendMail(
      data.artist?.email,
      status === "accepted" ? `🎉 Angenommen: ${data.tracks?.title}` : `Feedback zu ${data.tracks?.title}`,
      decisionMail({ track: data.tracks?.title ?? "", playlist: data.playlists?.name ?? "", accepted: status === "accepted", feedback: data.feedback }),
    ).catch(() => false);
  }
  revalidatePath("/curator");
  return { done: status };
}
