import Link from "next/link";
import { SITE } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

export async function Footer() {
  const { t } = await getT();
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 text-sm text-muted">
        <span>© {new Date().getFullYear()} {t.footer.provider}</span>
        <span className="ml-auto flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/playlists" className="hover:text-ink sm:hidden">{t.nav.playlists}</Link>
          <Link href="/faq" className="hover:text-ink">{t.footer.faq}</Link>
          <Link href="/curator/apply" className="hover:text-ink">{t.footer.becomeCurator}</Link>
          <a href={SITE.spotifyProfile} className="hover:text-ink" target="_blank" rel="noreferrer">{t.footer.onSpotify}</a>
          <Link href="/impressum" className="hover:text-ink">{t.footer.imprint}</Link>
          <Link href="/datenschutz" className="hover:text-ink">{t.footer.privacy}</Link>
          <Link href="/agb" className="hover:text-ink">{t.footer.terms}</Link>
        </span>
      </div>
    </footer>
  );
}
