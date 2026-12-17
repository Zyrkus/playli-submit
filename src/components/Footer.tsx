import Link from "next/link";
import { SITE } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 text-sm text-muted">
        <span>© {new Date().getFullYear()} Playli Network · a Division of ZYRKUS GmbH</span>
        <span className="ml-auto flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/faq" className="hover:text-ink">FAQ</Link>
          <Link href="/curator/apply" className="hover:text-ink">Kurator werden</Link>
          <a href={SITE.spotifyProfile} className="hover:text-ink" target="_blank" rel="noreferrer">Playli auf Spotify</a>
          <Link href="/impressum" className="hover:text-ink">Impressum</Link>
          <Link href="/datenschutz" className="hover:text-ink">Datenschutz</Link>
          <Link href="/agb" className="hover:text-ink">AGB</Link>
        </span>
      </div>
    </footer>
  );
}
