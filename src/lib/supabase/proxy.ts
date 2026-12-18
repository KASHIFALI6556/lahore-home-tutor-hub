import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "./env";

const isProtected = (p: string) => p === "/dashboard" || p.startsWith("/dashboard/") || p === "/admin" || p.startsWith("/admin/");
const isAuthPage = (p: string) => p === "/login" || p === "/register";

function redirectKeepingCookies(request: NextRequest, to: string, from: NextResponse) {
  const url = request.nextUrl.clone();
  const [pathname, search = ""] = to.split("?");
  url.pathname = pathname;
  url.search = search ? `?${search}` : "";
  const res = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}

/**
 * Runs on protected + login/register routes. It (1) refreshes the Supabase session
 * cookie so people stay logged in, and (2) sends logged-out visitors away from
 * protected pages. This is a first gate only: every protected page ALSO checks the
 * user and role on the server (see lib/auth/session.ts).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const path = request.nextUrl.pathname;

  if (!isSupabaseConfigured()) {
    return isProtected(path) ? redirectKeepingCookies(request, "/login", response) : response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let userId: string | null = null;
  try {
    // getUser() verifies the token with Supabase; getSession() alone must not be trusted on the server.
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  if (!userId && isProtected(path)) {
    const next = encodeURIComponent(path + request.nextUrl.search);
    return redirectKeepingCookies(request, `/login?next=${next}`, response);
  }
  if (userId && isAuthPage(path)) return redirectKeepingCookies(request, "/dashboard", response);
  return response;
}
