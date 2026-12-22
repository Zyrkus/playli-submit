import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { LOCALE } from "@/lib/i18n/dict";
import { CMP } from "@/lib/compare-i18n";
import { loadRows, loadSongs } from "@/lib/compare-data";
import { addSong, refreshStats, saveWindows } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  return { title: CMP[lang].title };
}

export default async function Compare({ searchParams }: PageProps<"/compare">) {
  const sp = await searchParams;
  const { lang } = await getT();
  const x = CMP[lang];
  const L = LOCALE[lang];
  const { supabase, profile } = await requireUser("/compare");

  const songs = await loadSongs(supabase, profile);
  const byId = new Map(songs.map((s) => [s.id, s]));
  const raw = sp.t;
  const wanted = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter((id) => byId.has(id)).slice(0, 8);
  const sel = wanted.map((id) => byId.get(id)!);
  const rows = sel.length >= 2 ? await loadRows(supabase, wanted, x) : [];

  async function refresh() {
    "use server";
    await refreshStats(wanted);
  }
  const pdfHref = `/compare/pdf?${wanted.map((id) => `t=${id}`).join("&")}`;

  return (
    <div className="py-12">
      <Link href="/dashboard" className="text-sm text-muted hover:underline">← {x.back}</Link>
      <h1 className="mt-2 text-3xl font-black">{x.title}</h1>
      <p className="mt-2 max-w-2xl text-muted">{x.lead}</p>

      <form className="card mt-8 p-5" method="get">
        <h2 className="font-bold">{x.pick}</h2>
        {songs.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{x.none}</p>
        ) : (
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {songs.map((t) => (
              <label key={t.id} className="flex items-center gap-3 rounded-lg border border-line p-2">
                <input type="checkbox" name="t" value={t.id} defaultChecked={wanted.includes(t.id)} />
                <span className="font-medium">{t.title}</span>
                <span className="text-xs text-muted">{t.release_date ?? ""}</span>
              </label>
            ))}
          </div>
        )}
        {songs.length > 0 && <button className="btn btn-primary mt-4">{x.compare}</button>}
      </form>

      {sel.length === 1 && <p className="mt-6 text-sm text-muted">{x.pickMore}</p>}
      {sel.length >= 2 && (
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <form action={refresh}><button className="btn btn-ghost">{x.refresh}</button></form>
            <a href={pdfHref} className="btn btn-primary">{x.pdf}</a>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-2">{x.metric}</th>
                  {sel.map((t) => <th key={t.id} className="py-2 pr-2">{t.title}<div className="text-xs font-normal">{x.released} {t.release_date ?? x.noData}</div></th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const max = Math.max(...r.vals.map((v) => v ?? 0));
                  return (
                    <tr key={r.label} className="border-t border-line">
                      <td className="py-3 text-muted">{r.label}</td>
                      {r.vals.map((v, i) => (
                        <td key={i} className="py-3 pr-2">
                          <div className={v != null && v === max && max > 0 ? "font-bold" : ""} title={v != null && v === max && max > 0 ? x.best : undefined}>{fmt(v, L)}</div>
                          <div className="mt-1 h-1.5 rounded bg-surface-2"><div className="h-1.5 rounded bg-ink" style={{ width: `${v && max ? Math.round((100 * v) / max) : 0}%` }} /></div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {songs.length > 0 && (
        <div className="card mt-10 p-5">
          <h2 className="font-bold">{x.enter}</h2>
          <p className="mt-1 text-sm text-muted">{x.enterLead}</p>
          <form action={saveWindows} className="mt-4 grid gap-3 md:grid-cols-4">
            <select name="track" className="input md:col-span-4" aria-label={x.song}>
              {songs.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <input name="s24" inputMode="numeric" placeholder={x.s24} className="input" />
            <input name="s7" inputMode="numeric" placeholder={x.s7} className="input" />
            <input name="s28" inputMode="numeric" placeholder={x.s28} className="input" />
            <div />
            <textarea name="daily" rows={3} placeholder={x.daily} className="input md:col-span-4" />
            <button className="btn btn-primary md:w-fit">{x.save}</button>
          </form>
        </div>
      )}

      <form action={addSong} className="card mt-6 flex flex-wrap gap-3 p-5">
        <input name="link" placeholder={x.addPh} className="input min-w-[240px] flex-1" />
        <button className="btn btn-ghost">{x.add}</button>
      </form>
    </div>
  );
}
