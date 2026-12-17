import Link from "next/link";
import type { Metadata } from "next";
import { PlaylistCard } from "@/components/PlaylistCard";
import { getPublicPlaylists } from "@/lib/data";

export const metadata: Metadata = { title: "Playlists" };

export default async function PlaylistsPage() {
  const playlists = await getPublicPlaylists();
  return (
    <div className="py-12">
      <h1 className="text-3xl font-black">Playlists für Einreichungen</h1>
      <p className="mt-2 text-muted">Alle Listen, die gerade neue Musik suchen. Klick auf den Namen öffnet Spotify.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {playlists.map((p) => <PlaylistCard key={p.id} p={p} />)}
      </div>
      {playlists.length === 0 && <p className="mt-8 text-muted">Noch keine Playlists eingetragen.</p>}
      <div className="mt-10"><Link href="/submit" className="btn btn-primary">Song einreichen</Link></div>
    </div>
  );
}
