import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { tf } from "@/lib/i18n/dict";
import { IMPRESSUM } from "@/lib/config";
import { longDate } from "@/lib/format";
import { changeEmail, deleteAccount, restoreAccount, saveAccountProfile } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.account };
}

function Notice({ kind, children }: { kind: "ok" | "bad"; children: React.ReactNode }) {
  const cls = kind === "ok" ? "border-ok/40 bg-ok/10" : "border-bad/40 bg-bad/10 text-bad";
  return <div className={`rounded-xl border p-3 text-sm ${cls}`}>{children}</div>;
}

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const sp = await searchParams;
  const { lang, t } = await getT();
  const a = t.account;
  const { user, profile } = await requireUser("/account");
  const ok = typeof sp.ok === "string" ? sp.ok : "";
  const err = typeof sp.fehler === "string" ? sp.fehler : "";
  const pendingUntil = profile.deletion_requested_at
    ? longDate(new Date(new Date(profile.deletion_requested_at).getTime() + 30 * 864e5).toISOString(), lang)
    : null;
  const insta = profile.instagram ? `@${profile.instagram.replace(/^@+/, "")}` : "";

  return (
    <div className="mx-auto max-w-2xl py-12">
      <h1 className="text-3xl font-black">{a.title}</h1>
      <p className="mt-2 text-muted">{a.lead}</p>

      {ok === "wiederhergestellt" && <div className="mt-6"><Notice kind="ok">{a.restored}</Notice></div>}
      {pendingUntil && (
        <section className="mt-6 rounded-2xl border border-warn/50 bg-warn/10 p-6">
          <h2 className="text-lg font-bold">{a.pendingTitle}</h2>
          <p className="mt-2 text-sm">{tf(a.pendingText, { date: pendingUntil })}</p>
          <form action={restoreAccount} className="mt-4"><button className="btn btn-primary">{a.restoreBtn}</button></form>
        </section>
      )}

      {/* Profil */}
      <section id="profil" className="card mt-8 scroll-mt-24 p-6">
        <h2 className="text-lg font-bold">{a.profile}</h2>
        <p className="mt-1 text-sm text-muted">{a.profileLead}</p>
        <div className="mt-4 space-y-3">
          {ok === "profil" && <Notice kind="ok">{a.saved}</Notice>}
          {err === "spotify" && <Notice kind="bad">{a.errSpotify}</Notice>}
        </div>
        <form action={saveAccountProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">{a.displayName}</span>
            <input name="display_name" defaultValue={profile.display_name ?? ""} maxLength={60} className="input mt-1" />
          </label>
          <label className="block">
            <span className="label">{a.artistName}</span>
            <input name="artist_name" defaultValue={profile.artist_name ?? ""} maxLength={120} className="input mt-1" />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">{a.spotify}</span>
            <input name="spotify_artist_url" type="url" inputMode="url" defaultValue={profile.spotify_artist_url ?? ""} placeholder={a.spotifyPh} className="input mt-1" />
          </label>
          <label className="block">
            <span className="label">{a.instagram}</span>
            <input name="instagram" defaultValue={insta} placeholder={a.instagramPh} className="input mt-1" />
          </label>
          <label className="block">
            <span className="label">{a.lang}</span>
            <select name="lang" defaultValue={profile.lang ?? lang} className="input mt-1">
              <option value="de">Deutsch</option>
              <option value="en">English</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <button className="btn btn-primary">{a.save}</button>
          </div>
        </form>
      </section>

      {/* E-Mail */}
      <section id="email" className="card mt-6 scroll-mt-24 p-6">
        <h2 className="text-lg font-bold">{a.email}</h2>
        <p className="mt-1 text-sm text-muted">{a.emailLead}</p>
        <p className="mt-4 text-sm"><span className="text-muted">{a.current}:</span> <b>{user.email}</b></p>
        <div className="mt-3 space-y-3">
          {ok === "emailsent" && <Notice kind="ok">{a.emailSent}</Notice>}
          {ok === "email" && <Notice kind="ok">{a.emailChanged}</Notice>}
          {err === "email" && <Notice kind="bad">{a.errEmail}</Notice>}
          {err === "gleich" && <Notice kind="bad">{a.errEmailSame}</Notice>}
          {err === "emailfail" && <Notice kind="bad">{a.errEmailFail}</Notice>}
        </div>
        <form action={changeEmail} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1">
            <span className="label">{a.newEmail}</span>
            <input name="email" type="email" required autoComplete="email" className="input mt-1" />
          </label>
          <button className="btn btn-ghost">{a.change}</button>
        </form>
      </section>

      {/* Sitzung */}
      <section className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-lg font-bold">{a.session}</h2>
          <p className="mt-1 text-sm text-muted">{a.sessionLead}</p>
        </div>
        <form action="/auth/signout" method="post"><button className="btn btn-ghost">{t.nav.logout}</button></form>
      </section>

      {/* Löschen */}
      {!pendingUntil && <section id="loeschen" className="mt-6 scroll-mt-24 rounded-2xl border border-bad/40 p-6">
        <h2 className="text-lg font-bold text-bad">{a.delete}</h2>
        <p className="mt-2 text-sm text-muted">{a.deleteLead}</p>
        <div className="mt-3 space-y-3">
          {err === "wort" && <Notice kind="bad">{tf(a.errDeleteWord, { word: a.deleteWord })}</Notice>}
          {err === "rolle" && <Notice kind="bad">{tf(a.errDeleteRole, { email: IMPRESSUM.email })}</Notice>}
          {err === "loeschen" && <Notice kind="bad">{a.errDeleteFail}</Notice>}
        </div>
        <form action={deleteAccount} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1">
            <span className="label">{tf(a.deleteConfirm, { word: a.deleteWord })}</span>
            <input name="confirm" required autoComplete="off" className="input mt-1" />
          </label>
          <button className="btn border border-bad/60 bg-bad/10 text-bad hover:bg-bad/20">{a.deleteBtn}</button>
        </form>
      </section>}
    </div>
  );
}
