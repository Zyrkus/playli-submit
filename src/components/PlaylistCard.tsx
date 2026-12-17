import { fmt } from "@/lib/format";
import type { Playlist } from "@/lib/types";

export function Cover({ src, alt, size = 64 }: { src: string | null; alt: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={size} height={size} className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="shrink-0 rounded-lg bg-gradient-to-br from-accent to-accent-2" style={{ width: size, height: size }} />
  );
}

export function PlaylistCard({ p, extra }: { p: Playlist; extra?: React.ReactNode }) {
  return (
    <div className="card flex gap-4 p-4">
      <Cover src={p.image_url} alt={p.name} size={72} />
      <div className="min-w-0 flex-1">
        <a
          href={`https://open.spotify.com/playlist/${p.spotify_id}`}
          target="_blank"
          rel="noreferrer"
          className="line-clamp-2 font-semibold hover:underline"
        >
          {p.name}
        </a>
        <div className="mt-0.5 text-sm text-muted">
          {fmt(p.followers)} Follower · {p.premium_cost} Credit{p.premium_cost > 1 ? "s" : ""}
          {!p.allow_free && " · nur Premium"}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {p.tags.slice(0, 5).map((t) => (
            <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{t}</span>
          ))}
        </div>
        {extra}
      </div>
    </div>
  );
}
