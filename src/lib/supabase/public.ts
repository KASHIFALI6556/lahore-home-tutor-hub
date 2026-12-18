import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "./env";

/**
 * Cookie-free client for PUBLIC reads (the approved tutor listing). It always acts
 * as the logged-out `anon` role, so pages that use it can still be cached.
 * Returns null when Supabase env vars are not set.
 */
export function createPublicClient() {
  if (!isSupabaseConfigured()) return null;
  return createSupabaseClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
