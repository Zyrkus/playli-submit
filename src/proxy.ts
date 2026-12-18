import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/env";

const PROTECTED = ["/dashboard", "/account", "/submit", "/credits", "/curator", "/admin"];

/** Empfehlung merken: /c/<slug> oder ?ref=<slug> setzt 30 Tage ein Cookie. */
function refSlug(request: NextRequest) {
  const m = request.nextUrl.pathname.match(/^\/c\/([a-z0-9-]{2,80})\/?$/);
  const q = request.nextUrl.searchParams.get("ref");
  const slug = m?.[1] ?? (q && /^[a-z0-9-]{2,80}$/.test(q) ? q : null);
  return slug;
}

export async function proxy(request: NextRequest) {
  const response = await session(request);
  const slug = refSlug(request);
  if (slug && response.status < 300) {
    response.cookies.set("ref", slug, { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", httpOnly: true, secure: true });
  }
  return response;
}

async function session(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!supabaseConfigured) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  if (!data?.claims && PROTECTED.some((p) => path === p || path.startsWith(p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/stripe/webhook|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
