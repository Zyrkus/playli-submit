import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { tf } from "@/lib/i18n/dict";
import { longDate } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.account.deletedTitle, robots: { index: false } };
}

export default async function AccountDeletedPage({ searchParams }: PageProps<"/account-deleted">) {
  const sp = await searchParams;
  const { lang, t } = await getT();
  const date = typeof sp.bis === "string" ? longDate(sp.bis, lang) : "";
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="text-3xl font-black">{t.account.deletedTitle}</h1>
      {date && <p className="mt-4 text-muted">{tf(t.account.deletedText, { date })}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/login?next=/account" className="btn btn-primary">{t.account.deletedLogin}</Link>
        <Link href="/" className="btn btn-ghost">{t.account.backHome}</Link>
      </div>
    </div>
  );
}
