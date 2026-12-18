import Link from "next/link";
import { fmt } from "@/lib/format";
import { tf, type Dict } from "@/lib/i18n/dict";
import type { Playlist } from "@/lib/types";

export function Cover({ src, alt, size = 64 }: { src: string | null; alt: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={size} height={size} className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="shrink-0 rounded-lg bg-gradient-to-br from-accent to-accent-2" style={{ width: size, height: size }} />
  );
}

export function PlaylistCard({ p, t, locale, extra }: { p: Playlist & { track_count?: number | null; curators?: { name: string; slug: string; is_playli: boolean } | null }; t: Dict["playlists"]; locale: string; extra?: React.ReactNode }) {
  const size = p.followers != null
    ? tf(t.followers, { n: fmt(p.followers, locale) })
    : p.track_count != null ? tf(t.songs, { n: fmt(p.track_count, locale) }) : null;
  return (
    <div className="card flex gap-4 p-4">
      <Cover src={p.image_url} alt={p.name} size={72} />
      <div className="min-w-0 flex-1">
        <a href={`https://open.spotify.com/playlist/${p.spotify_id}`} target="_blank" rel="noreferrer" className="line-clamp-2 font-semibold hover:underline">
          {p.name}
        </a>
        {p.curators && !p.curators.is_playli && (
          <Link href={`/c/${p.curators.slug}`} className="text-xs text-accent hover:underline">{tf(t.by, { name: p.curators.name })}</Link>
        )}
        <div className="mt-0.5 text-sm text-muted">
          {size && `${size} · `}{tf(p.premium_cost > 1 ? t.creditsN : t.credit, { n: p.premium_cost })}
          {!p.allow_free && ` · ${t.premiumOnly}`}
          {p.market === "lofi_intl" && ` · ${t.intl}`}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {p.tags.slice(0, 5).map((tag) => (
            <span key={tag} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{tag}</span>
          ))}
        </div>
        {extra}
      </div>
    </div>
  );
}
