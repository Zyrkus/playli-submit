import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { euro } from "@/lib/config";
import { Stat, dateFmt as dateDE } from "@/components/ui";
import { approveCurator, grantCredits, saveSettings, syncAllPlaylists } from "./actions";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

  const [{ count: users }, { count: subs }, { data: sales }, { data: curators }, { data: settings }, { data: recent }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("submissions").select("id", { count: "exact", head: true }),
    supabase.from("credit_ledger").select("amount_cents").eq("reason", "purchase").gte("created_at", monthStart),
    supabase.from("curators").select("id, name, bio, website, approved, is_playli, created_at").order("approved").order("created_at", { ascending: false }),
    supabase.from("settings").select("*").single(),
    supabase.from("profiles").select("email, artist_name, credits, created_at").order("created_at", { ascending: false }).limit(10),
  ]);
  const revenue = (sales ?? []).reduce((s, r) => s + (r.amount_cents ?? 0), 0);

  return (
    <div className="py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-black">Admin</h1>
        <form action={syncAllPlaylists}>
          <button className="btn btn-ghost">↻ Cover &amp; Daten von Spotify laden</button>
        </form>
      </div>
      {typeof sp.sync === "string" && (
        <div className="mt-4 rounded-xl border border-ok/40 bg-ok/10 p-4 text-sm">
          ✓ {sp.sync.split("-")[0]} von {sp.sync.split("-")[1]} Playlists aktualisiert.
        </div>
      )}
      <div className="mt-8 grid grid-cols-3 gap-4">
        <Stat label="Nutzer" value={users ?? 0} />
        <Stat label="Einreichungen" value={subs ?? 0} />
        <Stat label="Umsatz Monat" value={euro(revenue)} hint="brutto, laut Stripe-Webhook" />
      </div>

      <section className="mt-12">
        <h2 className="text-xl font-bold">Kuratoren</h2>
        <div className="mt-4 space-y-3">
          {(curators ?? []).map((c) => (
            <div key={c.id} className="card flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{c.name} {c.is_playli && <span className="text-xs text-muted">(Playli)</span>}</div>
                <div className="text-sm text-muted">{c.website} · {dateDE(c.created_at)}</div>
                {c.bio && <p className="mt-1 text-sm text-muted">{c.bio}</p>}
              </div>
              {!c.is_playli && (
                <form action={approveCurator}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="approve" value={c.approved ? "0" : "1"} />
                  <button className={`btn ${c.approved ? "btn-ghost" : "btn-primary"} !py-1.5`}>{c.approved ? "Sperren" : "Freischalten"}</button>
                </form>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-6 md:grid-cols-2">
        <form action={grantCredits} className="card space-y-3 p-6">
          <h2 className="font-bold">Credits gutschreiben</h2>
          <input name="email" type="email" placeholder="E-Mail des Nutzers" className="input" required />
          <input name="amount" type="number" placeholder="Anzahl (negativ = abziehen)" className="input" required />
          <button className="btn btn-ghost">Buchen</button>
        </form>
        <form action={saveSettings} className="card space-y-3 p-6">
          <h2 className="font-bold">Regeln</h2>
          <label className="block text-sm">Kostenlose Einreichungen pro Woche
            <input name="free_per_week" type="number" defaultValue={settings?.free_per_week} className="input mt-1" /></label>
          <label className="block text-sm">Premium-Antwortzeit (Stunden)
            <input name="premium_response_hours" type="number" defaultValue={settings?.premium_response_hours} className="input mt-1" /></label>
          <label className="block text-sm">Mindestlänge Feedback bei Premium-Absage
            <input name="min_feedback_chars" type="number" defaultValue={settings?.min_feedback_chars} className="input mt-1" /></label>
          <button className="btn btn-ghost">Speichern</button>
        </form>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold">Neue Nutzer</h2>
        <div className="card mt-4 divide-y divide-line text-sm">
          {(recent ?? []).map((u) => (
            <div key={u.email} className="flex justify-between p-3">
              <span>{u.artist_name ?? u.email} <span className="text-muted">· {u.email}</span></span>
              <span className="text-muted">{u.credits} Cr · {dateDE(u.created_at)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
