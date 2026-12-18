import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 renamed `middleware.ts` to `proxy.ts`.
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Only the routes that need a session. Public marketing pages stay fully static.
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/register"],
};
