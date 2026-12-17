import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = { title: "Kurator werden" };

export default async function ApplyPage() {
  const { supabase, user } = await requireUser("/curator/apply");
  const { data: mine } = await supabase.from("curators").select("name, approved").eq("owner_id", user.id).maybeSingle();

  return (
    <div className="mx-auto max-w-xl py-12">
      <h1 className="text-3xl font-black">Kurator werden</h1>
      <p className="mt-2 text-muted">
        Playli Submit öffnet sich Schritt für Schritt für unabhängige Kuratoren aus Deutschland, Österreich und der
        Schweiz. Wir nehmen nur Listen mit echten Hörern auf – keine Bot-Follower, keine bezahlten Platzierungen.
      </p>
      <div className="card mt-8 p-6">
        {mine ? (
          mine.approved ? (
            <p>✓ „{mine.name}“ ist freigeschaltet. <Link href="/curator" className="underline">Zum Kuratoren-Bereich</Link></p>
          ) : (
            <p className="text-muted">Deine Bewerbung für „{mine.name}“ wird geprüft.</p>
          )
        ) : (
          <ApplyForm />
        )}
      </div>
    </div>
  );
}
