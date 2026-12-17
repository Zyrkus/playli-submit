"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function saveProfile(form: FormData) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const clean = (k: string) => String(form.get(k) ?? "").trim().slice(0, 200) || null;
  await supabase
    .from("profiles")
    .update({
      artist_name: clean("artist_name"),
      spotify_artist_url: clean("spotify_artist_url"),
      instagram: clean("instagram"),
    })
    .eq("id", auth.user.id);
  revalidatePath("/dashboard");
}
