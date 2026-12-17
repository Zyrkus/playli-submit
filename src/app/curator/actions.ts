"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { decisionMail, sendMail } from "@/lib/email";
import { getT } from "@/lib/i18n/server";
import { DICTS, dbError, tf, type Lang } from "@/lib/i18n/dict";

export type DecideState = { error?: string; done?: "accepted" | "declined" };

export async function decide(_: DecideState, form: FormData): Promise<DecideState> {
  const id = String(form.get("id"));
  const status = form.get("decision") === "accepted" ? "accepted" : "declined";
  const feedback = String(form.get("feedback") ?? "").slice(0, 1500);

  const { t } = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_submission", { p_id: id, p_status: status, p_feedback: feedback });
  if (error) return { error: dbError(t, error.message) };

  const { data } = await supabase
    .from("submissions")
    .select("feedback, tracks(title), playlists(name), artist:profiles!artist_id(email, lang)")
    .eq("id", id)
    .single<{ feedback: string | null; tracks: { title: string } | null; playlists: { name: string } | null; artist: { email: string | null; lang: Lang | null } | null }>();
  if (data) {
    const m = DICTS[data.artist?.lang ?? "de"].mail;
    const track = data.tracks?.title ?? "";
    await sendMail(
      data.artist?.email,
      tf(status === "accepted" ? m.acceptedSubject : m.declinedSubject, { track }),
      decisionMail(m, { track, playlist: data.playlists?.name ?? "", accepted: status === "accepted", feedback: data.feedback }),
    ).catch(() => false);
  }
  revalidatePath("/curator");
  return { done: status };
}
