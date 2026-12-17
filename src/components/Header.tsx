import Link from "next/link";
import { getSession } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supabase/env";
import { Logo } from "./Logo";

export async function Header() {
  const { profile } = supabaseConfigured ? await getSession() : { profile: null };
  const isCurator = profile && (profile.role === "curator" || profile.role === "admin");
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4">
        <Link href="/" className="shrink-0 text-xl"><Logo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" /></Link>
        <nav className="ml-auto flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap text-sm [scrollbar-width:none]">
          <Link href="/playlists" className="rounded-full px-3 py-2 text-muted hover:text-ink">Playlists</Link>
          {profile ? (
            <>
              <Link href="/dashboard" className="rounded-full px-3 py-2 text-muted hover:text-ink">Dashboard</Link>
              {isCurator && (
                <Link href="/curator" className="rounded-full px-3 py-2 text-muted hover:text-ink">Kuratieren</Link>
              )}
              {profile.role === "admin" && (
                <Link href="/admin" className="rounded-full px-3 py-2 text-muted hover:text-ink">Admin</Link>
              )}
              <Link href="/credits" className="chip hidden sm:inline-block">{profile.credits} Credits</Link>
              <Link href="/submit" className="btn btn-primary ml-1 shrink-0 !px-4 !py-2">Einreichen</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-full px-3 py-2 text-muted hover:text-ink">Login</Link>
              <Link href="/submit" className="btn btn-primary ml-1 shrink-0 !px-4 !py-2"><span className="sm:hidden">Einreichen</span><span className="hidden sm:inline">Song einreichen</span></Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
