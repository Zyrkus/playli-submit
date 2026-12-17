import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="py-24 text-center">
      <h1 className="gradient-text text-5xl font-black">404</h1>
      <p className="mt-4 text-muted">{t.notFound.text}</p>
      <Link href="/" className="btn btn-ghost mt-8">{t.notFound.home}</Link>
    </div>
  );
}
