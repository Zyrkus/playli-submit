import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ApplyForm } from "./ApplyForm";
import { getT } from "@/lib/i18n/server";
import { tf } from "@/lib/i18n/dict";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.apply };
}

export default async function ApplyPage() {
  const { t } = await getT();
  const a = t.apply;
  const { supabase, user } = await requireUser("/curator/apply");
  const { data: mine } = await supabase.from("curators").select("name, approved").eq("owner_id", user.id).maybeSingle();

  return (
    <div className="mx-auto max-w-xl py-12">
      <h1 className="text-3xl font-black">{a.title}</h1>
      <p className="mt-2 text-muted">{a.lead}</p>
      <div className="card mt-8 p-6">
        {mine ? (
          mine.approved ? (
            <p>{tf(a.approved, { name: mine.name })} <Link href="/curator" className="underline">{a.toArea}</Link></p>
          ) : (
            <p className="text-muted">{tf(a.pending, { name: mine.name })}</p>
          )
        ) : (
          <ApplyForm t={a} />
        )}
      </div>
    </div>
  );
}
