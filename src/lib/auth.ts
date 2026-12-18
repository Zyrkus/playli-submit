import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single<Profile>();
  return { supabase, user: data.user, profile };
}

export async function requireUser(next = "/dashboard") {
  const s = await getSession();
  if (!s.user || !s.profile) redirect(`/login?next=${encodeURIComponent(next)}`);
  // Zur Löschung vorgemerkt: nur die Kontoseite (mit „Wiederherstellen“) ist erreichbar.
  if (s.profile.deletion_requested_at && next !== "/account") redirect("/account");
  return { ...s, user: s.user, profile: s.profile };
}

/** Kurator mit freigeschaltetem Profil (oder Admin). */
export async function requireCurator() {
  const s = await requireUser("/curator");
  const { data: curators } = await s.supabase
    .from("curators")
    .select("id, name, approved, is_playli, owner_id")
    .order("is_playli", { ascending: false });
  const own = (curators ?? []).filter((c) => c.approved && (c.owner_id === s.user.id || s.profile.role === "admin"));
  if (own.length === 0) redirect("/curator/apply");
  return { ...s, curators: own };
}

export async function requireAdmin() {
  const s = await requireUser("/admin");
  if (s.profile.role !== "admin") redirect("/dashboard");
  return s;
}
