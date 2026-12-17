import type { Metadata } from "next";
import Link from "next/link";
import { requireCurator } from "@/lib/auth";
import { fmt } from "@/lib/format";
import { Cover } from "@/components/PlaylistCard";
import { ALL_TAGS } from "@/lib/config";
import type { Playlist } from "@/lib/types";
import { deletePlaylist, refreshPlaylist, updatePlaylist } from "./actions";
import { AddPlaylistForm } from "./AddPlaylistForm";

export const metadata: Metadata = { title: "Playlists verwalten" };

export default async function CuratorPlaylists() {
  const { supabase, curators } = await requireCurator();
  const { data } = await supabase
    .from("playlists").select("*").in("curator_id", curators.map((c) => c.id)).order("sort").returns<Playlist[]>();

  return (
    <div className="py-12">
      <Link href="/curator" className="text-sm text-muted hover:text-ink">← Warteschlange</Link>
      <h1 className="mt-2 text-3xl font-black">Playlists verwalten</h1>
      <p className="mt-2 text-sm text-muted">
        Tags steuern das Matching. Bekannte Tags: {ALL_TAGS.join(", ")}.
      </p>

      <div className="mt-8"><AddPlaylistForm curators={curators.map((c) => ({ id: c.id, name: c.name }))} /></div>

      <div className="mt-8 space-y-4">
        {(data ?? []).map((p) => (
          <div key={p.id} className="card p-5">
            <div className="flex items-center gap-4">
              <Cover src={p.image_url} alt={p.name} size={56} />
              <div className="min-w-0 flex-1">
                <a href={`https://open.spotify.com/playlist/${p.spotify_id}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{p.name}</a>
                <div className="text-sm text-muted">{fmt(p.followers)} Follower</div>
              </div>
              <form action={refreshPlaylist}><input type="hidden" name="id" value={p.id} /><button className="text-sm text-muted hover:text-ink">↻ Spotify-Daten</button></form>
            </div>
            <form action={updatePlaylist} className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto_auto_auto] md:items-center">
              <input type="hidden" name="id" value={p.id} />
              <input name="tags" defaultValue={p.tags.join(", ")} className="input text-sm" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="accepts_submissions" defaultChecked={p.accepts_submissions} className="accent-[#8b5cf6]" /> offen</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allow_free" defaultChecked={p.allow_free} className="accent-[#8b5cf6]" /> Free</label>
              <label className="flex items-center gap-2 text-sm">Credits <input type="number" name="premium_cost" min={1} max={10} defaultValue={p.premium_cost} className="input !w-16 !py-1" /></label>
              <div className="flex items-center gap-2">
                <input type="number" name="sort" defaultValue={p.sort} className="input !w-20 !py-1" title="Reihenfolge" />
                <button className="btn btn-ghost !py-1.5">Speichern</button>
              </div>
            </form>
            <form action={deletePlaylist} className="mt-2 text-right">
              <input type="hidden" name="id" value={p.id} />
              <button className="text-xs text-muted hover:text-bad">Entfernen (mit Einreichungen: nur schließen)</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
