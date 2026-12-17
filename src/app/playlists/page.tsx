import Link from "next/link";
import type { Metadata } from "next";
import { PlaylistCard } from "@/components/PlaylistCard";
import { getPublicPlaylists } from "@/lib/data";
import { getT } from "@/lib/i18n/server";
import { LOCALE } from "@/lib/i18n/dict";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.playlists };
}

export default async function PlaylistsPage() {
  const { lang, t } = await getT();
  const playlists = await getPublicPlaylists();
  return (
    <div className="py-12">
      <h1 className="text-3xl font-black">{t.playlists.title}</h1>
      <p className="mt-2 text-muted">{t.playlists.lead}</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {playlists.map((p) => <PlaylistCard key={p.id} p={p} t={t.playlists} locale={LOCALE[lang]} />)}
      </div>
      {playlists.length === 0 && <p className="mt-8 text-muted">{t.playlists.empty}</p>}
      <div className="mt-10"><Link href="/submit" className="btn btn-primary">{t.home.ctaSubmit}</Link></div>
    </div>
  );
}
