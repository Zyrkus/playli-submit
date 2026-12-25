import type { Metadata } from "next";
import Link from "next/link";
import { requireCurator } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { suggestedCredits } from "@/lib/pricing";
import { Cover } from "@/components/PlaylistCard";
import { ALL_TAGS } from "@/lib/config";
import type { Playlist } from "@/lib/types";
import { deletePlaylist, refreshPlaylist, updatePlaylist } from "./actions";
import { AddPlaylistForm } from "./AddPlaylistForm";
import { getT } from "@/lib/i18n/server";
import { LOCALE, tf } from "@/lib/i18n/dict";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.curatorPlaylists };
}

export default async function CuratorPlaylists() {
  const { lang, t } = await getT();
  const c = t.cur;
  const { supabase, curators } = await requireCurator();
  const { data } = await supabase
    .from("playlists").select("*").in("curator_id", curators.map((c) => c.id)).order("sort").returns<Playlist[]>();

  return (
    <div className="py-12">
      <Link href="/curator" className="text-sm text-muted hover:text-ink">{c.back}</Link>
      <h1 className="mt-2 text-3xl font-black">{c.manage}</h1>
      <p className="mt-2 text-sm text-muted">
        {tf(c.tagsHint, { tags: ALL_TAGS.join(", ") })}
      </p>

      <div className="mt-8"><AddPlaylistForm curators={curators.map((x) => ({ id: x.id, name: x.name }))} t={c} /></div>

      <div className="mt-8 space-y-4">
        {(data ?? []).map((p) => (
          <div key={p.id} className="card p-5">
            <div className="flex items-center gap-4">
              <Cover src={p.image_url} alt={p.name} size={56} />
              <div className="min-w-0 flex-1">
                <a href={`https://open.spotify.com/playlist/${p.spotify_id}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{p.name}</a>
                {p.approved === false && <span className="ml-2 rounded-full bg-warn/15 px-2 py-0.5 text-xs text-warn">{c.awaitingReview}</span>}
                <div className="text-sm text-muted">{tf(t.playlists.followers, { n: fmt(p.followers, LOCALE[lang]) })}</div>
              </div>
              <form action={refreshPlaylist}><input type="hidden" name="id" value={p.id} /><button className="text-sm text-muted hover:text-ink">{c.refresh}</button></form>
            </div>
            <form action={updatePlaylist} className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto_auto_auto_auto] md:items-center">
              <input type="hidden" name="id" value={p.id} />
              <input name="tags" defaultValue={p.tags.join(", ")} className="input text-sm" />
              <select name="market" defaultValue={p.market ?? "gsa"} className="input !w-auto !py-1 text-sm" title={c.market}>
                <option value="gsa">{c.marketGsaShort}</option>
                <option value="lofi_intl">{c.marketLofiShort}</option>
              </select>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="accepts_submissions" defaultChecked={p.accepts_submissions} className="accent-[#23addc]" /> {c.open}</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allow_free" defaultChecked={p.allow_free} className="accent-[#23addc]" /> {c.free}</label>
              <label className="flex items-center gap-2 text-sm">{c.credits} <input type="number" name="premium_cost" min={1} max={10} defaultValue={p.premium_cost} className="input !w-16 !py-1" />
                {suggestedCredits(p.followers) != null && (
                  <span className="text-xs text-muted" title={c.suggestedCreditsTitle}>{tf(c.suggestedCredits, { n: suggestedCredits(p.followers)! })}</span>
                )}
              </label>
              <div className="flex items-center gap-2">
                <input type="number" name="sort" defaultValue={p.sort} className="input !w-20 !py-1" title={c.order} />
                <button className="btn btn-ghost !py-1.5">{c.save}</button>
              </div>
            </form>
            <form action={deletePlaylist} className="mt-2 text-right">
              <input type="hidden" name="id" value={p.id} />
              <button className="text-xs text-muted hover:text-bad">{c.remove}</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
