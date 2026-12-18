import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Nach erfolgreichem Login: frisches Konto dem Kurator aus dem Empfehlungs-Cookie zuordnen.
 * Die Datenbank prüft selbst: nur neue Konten (< 1 Tag), nie sich selbst, nur freigeschaltete Kuratoren.
 */
export async function attributeReferral(userId: string) {
  const jar = await cookies();
  const slug = jar.get("ref")?.value;
  if (!slug) return;
  try {
    await createAdminClient().rpc("attribute_referral", { p_user: userId, p_slug: slug });
  } catch {
    /* Empfehlung ist optional */
  }
  jar.delete("ref");
}
