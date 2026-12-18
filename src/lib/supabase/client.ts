import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./env";

/** Supabase client for Client Components (used only to show login state in the header). */
export const createClient = () => createBrowserClient(supabaseUrl, supabaseKey);
