import Link from "next/link";
import { getSession } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getT } from "@/lib/i18n/server";
import { tf } from "@/lib/i18n/dict";
import { Logo } from "./Logo";
import { LangSwitch } from "./LangSwitch";

export async function Header() {
  const { lang, t } = await getT();
  const { profile } = supabaseConfigured ? await getSession() : { profile: null };
  const isCurator = profile && (profile.role === "curator" || profile.role === "admin");
  const link = "rounded-full px-3 py-2 text-muted hover:text-ink";
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4">
        <Link href="/" className="shrink-0 text-xl"><Logo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" /></Link>
        <nav className="ml-auto flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap text-sm [scrollbar-width:none]">
          <Link href="/playlists" className={`${link} hidden sm:inline`}>{t.nav.playlists}</Link>
          {profile ? (
            <>
              <Link href="/dashboard" className={link}>{t.nav.dashboard}</Link>
              {isCurator && <Link href="/curator" className={link}>{t.nav.curate}</Link>}
              {profile.role === "admin" && <Link href="/admin" className={link}>{t.nav.admin}</Link>}
              <Link href="/credits" className="chip hidden sm:inline-block">{tf(t.nav.credits, { n: profile.credits })}</Link>
              <Link href="/account" title={t.nav.account} aria-label={t.nav.account} className={`${link} inline-flex items-center gap-1.5`}>
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
                <span className="hidden lg:inline">{t.nav.account}</span>
              </Link>
              <form action="/auth/signout" method="post" className="contents">
                <button type="submit" title={t.nav.logout} aria-label={t.nav.logout} className={`${link} inline-flex items-center gap-1.5`}>
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" />
                  </svg>
                  <span className="hidden lg:inline">{t.nav.logout}</span>
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className={link}>{t.nav.login}</Link>
          )}
        </nav>
        <LangSwitch lang={lang} label={t.nav.language} />
        <Link href="/submit" className="btn btn-primary shrink-0 !px-4 !py-2">
          <span className="sm:hidden">{t.nav.submitShort}</span>
          <span className="hidden sm:inline">{t.nav.submitLong}</span>
        </Link>
      </div>
    </header>
  );
}
