import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** POST only (it changes state). The header's "Log out" button is a plain form post. */
export async function POST(request: NextRequest) {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" }); // this device only
  }
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
