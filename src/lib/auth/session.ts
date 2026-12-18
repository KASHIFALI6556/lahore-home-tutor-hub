import { cache } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { dashboardPathFor, type Role } from "./types";

export type Profile = {
  id: string;
  role: Role;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  /** "active" or "suspended" (Phase 5). Treated as "active" if the Phase 5 SQL has not been run yet. */
  account_status: "active" | "suspended";
  suspension_reason: string | null;
};

/** The verified logged-in user (checked with Supabase), or null. */
export const getCurrentUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
});

/** The logged-in user's own profile row (RLS only lets them read their own). */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  // "*" so this keeps working whether or not the Phase 5 columns exist yet.
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) console.error("[auth] could not load profile:", error.message);
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    id: String(row.id),
    role: row.role as Role,
    full_name: (row.full_name as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    account_status: row.account_status === "suspended" ? "suspended" : "active",
    suspension_reason: (row.suspension_reason as string | null) ?? null,
  };
});

/**
 * Use at the top of every protected page. Logged out -> /login.
 * Suspended account -> /account-suspended (the database also blocks every change they try).
 * Wrong role -> that person's own dashboard. Missing profile row (database not set up
 * yet) -> /dashboard, which explains the problem instead of looping.
 */
export async function requireRole(role: Role): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/dashboard");
  if (profile.account_status === "suspended") redirect("/account-suspended");
  if (profile.role !== role) redirect(dashboardPathFor(profile.role));
  return profile;
}
