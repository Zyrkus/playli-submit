import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.account.deletedTitle, robots: { index: false } };
}

export default async function AccountDeletedPage() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="text-3xl font-black">{t.account.deletedTitle}</h1>
      <p className="mt-4 text-muted">{t.account.deletedText}</p>
      <Link href="/" className="btn btn-ghost mt-8">{t.account.backHome}</Link>
    </div>
  );
}
