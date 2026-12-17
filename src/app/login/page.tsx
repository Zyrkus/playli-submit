import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { LoginForm } from "./LoginForm";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.login };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { t } = await getT();
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <div className="mx-auto max-w-md py-16">
      <h1 className="text-3xl font-black">{t.login.title}</h1>
      <p className="mt-2 text-muted">{t.login.lead}</p>
      {sp.error === "link" && <p className="mt-4 rounded-lg bg-bad/10 p-3 text-sm text-bad">{t.login.linkFailed}</p>}
      <div className="card mt-8 p-6"><LoginForm next={next} t={t.login} /></div>
    </div>
  );
}
