import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

/**
 * Shell for every /admin page: sidebar (desktop) or menu (mobile).
 * The role check here is a convenience; every page, server action and database function checks again.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await requireRole("admin");
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [queue, messages] = await Promise.all([
    supabase.from("teacher_profiles").select("id", head).in("verification_status", ["submitted", "under_review"]),
    supabase.from("contact_messages").select("id", head).eq("status", "new"),
  ]);
  const badges = { "/admin/teachers": queue.count ?? 0, "/admin/messages": messages.count ?? 0 };

  return (
    <div className="flex min-h-[calc(100vh-4.5rem)] flex-col bg-white lg:flex-row">
      <AdminNav name={me.full_name ?? me.email ?? "Administrator"} badges={badges} />
      <div className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">{children}</div>
    </div>
  );
}
