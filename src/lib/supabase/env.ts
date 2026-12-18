/**
 * Supabase connection settings. Read from environment variables only, never hardcoded.
 * Both values are PUBLIC by design (the publishable key is safe in the browser because
 * Row Level Security protects the data). Never put a service_role / secret key here.
 *
 * NEXT_PUBLIC_* variables must be written out in full like this so Next.js can inline
 * them into the browser bundle.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = (): boolean => Boolean(supabaseUrl && supabaseKey);
