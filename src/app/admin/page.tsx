import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { euro } from "@/lib/config";
import { Stat, dateFmt as dateDE } from "@/components/ui";
import { MIN_MARGIN_CENTS, worstMarginCents } from "@/lib/economics";
import { approveCurator, approvePlaylist, decidePayout, grantCredits, saveSettings, syncAllPlaylists } from "./actions";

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
  const [{ data: payouts }, { data: pendingPlaylists }] = await Promise.all([
    supabase.from("payout_requests").select("id, amount_cents, details, created_at, curators(name)").eq("status", "requested").order("created_at")
      .returns<{ id: string; amount_cents: number; details: string; created_at: string; curators: { name: string } | null }[]>(),
    supabase.from("playlists").select("id, name, spotify_id, image_url, tags, premium_cost, market, created_at, curators(name)").eq("approved", false).order("created_at")
      .returns<{ id: string; name: string; spotify_id: string; image_url: string | null; tags: string[]; premium_cost: number; market: string; created_at: string; curators: { name: string } | null }[]>(),
  ]);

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


      {(payouts ?? []).length > 0 && (
        <section id="auszahlungen" className="mt-12 scroll-mt-24">
          <h2 className="text-xl font-bold">Offene Auszahlungen</h2>
          <p className="mt-1 text-sm text-muted">Überweisen (PayPal/Bank), dann als bezahlt markieren. Ablehnen bucht das Geld ins Guthaben zurück.</p>
          <div className="mt-4 space-y-3">
            {(payouts ?? []).map((p) => (
              <div key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{p.curators?.name} · {euro(p.amount_cents)}</div>
                  <div className="font-mono text-sm text-muted">{p.details}</div>
                  <div className="text-xs text-muted">angefordert {dateDE(p.created_at)}</div>
                </div>
                <form action={decidePayout} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={p.id} />
                  <input name="note" placeholder="Notiz (optional)" className="input !w-48 !py-1.5" />
                  <button name="paid" value="1" className="btn btn-primary !py-1.5">Bezahlt</button>
                  <button name="paid" value="0" className="btn btn-ghost !py-1.5">Ablehnen</button>
                </form>
              </div>
            ))}
          </div>
        </section>
      )}

      {(pendingPlaylists ?? []).length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">Neue Playlists prüfen</h2>
          <p className="mt-1 text-sm text-muted">Vor der Freigabe prüfen: Hörer überwiegend aus DE/AT/CH (Ausnahme LoFi), echte Follower (Verlauf, Streams pro Hörer, Bot-Check).</p>
          <div className="mt-4 space-y-3">
            {(pendingPlaylists ?? []).map((p) => (
              <div key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
                {p.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt="" className="size-14 rounded-lg object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <a href={`https://open.spotify.com/playlist/${p.spotify_id}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{p.name}</a>
                  <div className="text-sm text-muted">{p.curators?.name} · {p.market === "lofi_intl" ? "LoFi international" : "DE/AT/CH"} · {p.premium_cost} Credit(s) · {p.tags.join(", ")}</div>
                </div>
                <form action={approvePlaylist} className="flex gap-2">
                  <input type="hidden" name="id" value={p.id} />
                  <button name="approve" value="1" className="btn btn-primary !py-1.5">Freigeben</button>
                  <button name="approve" value="0" className="btn btn-ghost !py-1.5">Ablehnen</button>
                </form>
              </div>
            ))}
          </div>
        </section>
      )}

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
        <form id="regeln" action={saveSettings} className="card scroll-mt-24 space-y-3 p-6">
          <h2 className="font-bold">Regeln</h2>
          {sp.regeln === "ok" && <p className="rounded-lg border border-ok/40 bg-ok/10 p-2 text-sm">✓ Gespeichert.</p>}
          {sp.regeln === "verlust" && (
            <p className="rounded-lg border border-bad/40 bg-bad/10 p-2 text-sm text-bad">
              Nicht gespeichert: Mit diesen Werten würde Playli im schlechtesten Fall weniger als {MIN_MARGIN_CENTS} Cent pro Credit verdienen.
            </p>
          )}
          <label className="block text-sm">Kostenlose Einreichungen pro Woche
            <input name="free_per_week" type="number" defaultValue={settings?.free_per_week} className="input mt-1" /></label>
          <label className="block text-sm">Premium-Antwortzeit (Stunden)
            <input name="premium_response_hours" type="number" defaultValue={settings?.premium_response_hours} className="input mt-1" /></label>
          <label className="block text-sm">Mindestlänge Feedback bei Premium-Absage
            <input name="min_feedback_chars" type="number" defaultValue={settings?.min_feedback_chars} className="input mt-1" /></label>
          <h3 className="pt-3 font-semibold">Kuratoren-Verdienst</h3>
          <p className="text-xs text-muted">
            Playli behält im schlechtesten Fall (günstigstes Paket, PayPal/Klarna, Top-Kurator, Empfehlung) aktuell{" "}
            <b>{settings ? (worstMarginCents(settings) / 100).toFixed(2).replace(".", ",") : "–"} €</b> pro Credit.
            Werte, die darunter auf weniger als {MIN_MARGIN_CENTS} Cent fallen, werden nicht gespeichert.
            Geschenkte Credits bringen Kuratoren nichts; Verdienst ist erst nach der Haltefrist auszahlbar.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">Kurator pro Credit (Cent)
              <input name="curator_cents_per_credit" type="number" defaultValue={settings?.curator_cents_per_credit} className="input mt-1" /></label>
            <label className="block text-sm">Top-Kurator pro Credit (Cent)
              <input name="top_curator_cents_per_credit" type="number" defaultValue={settings?.top_curator_cents_per_credit} className="input mt-1" /></label>
            <label className="block text-sm">Auszahlung ab (Cent)
              <input name="payout_min_cents" type="number" defaultValue={settings?.payout_min_cents} className="input mt-1" /></label>
            <label className="block text-sm">Empfehlung (% vom Netto)
              <input name="referral_pct" type="number" defaultValue={settings?.referral_pct} className="input mt-1" /></label>
            <label className="block text-sm">Haltefrist Verdienst (Tage, mind. 14)
              <input name="hold_days" type="number" defaultValue={settings?.hold_days} className="input mt-1" /></label>
            <label className="block text-sm">Empfehlung gilt (Monate)
              <input name="referral_months" type="number" defaultValue={settings?.referral_months} className="input mt-1" /></label>
          </div>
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
