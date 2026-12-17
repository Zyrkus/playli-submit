import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  const failed = sp.error === "link";
  return (
    <div className="mx-auto max-w-md py-16">
      <h1 className="text-3xl font-black">Anmelden</h1>
      <p className="mt-2 text-muted">Für Artists, Labels und Kuratoren.</p>
      {failed && <p className="mt-4 rounded-lg bg-bad/10 p-3 text-sm text-bad">Der Link war abgelaufen oder wurde in einem anderen Browser geöffnet. Fordere einfach einen neuen an oder nutze den Code.</p>}
      <div className="card mt-8 p-6"><LoginForm next={next} /></div>
    </div>
  );
}
