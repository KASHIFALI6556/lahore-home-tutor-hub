import type { Metadata } from "next";
import { AdminSettingsForm } from "@/components/admin/forms";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { SignOutForm } from "@/components/layout/sign-out-form";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Account settings" };

export default async function AdminSettingsPage() {
  const me = await requireRole("admin");
  return (
    <div className="max-w-2xl space-y-6">
      <AdminHeader title="Account settings" />
      <Panel title="Your profile" id="p-h">
        <AdminSettingsForm email={me.email ?? ""} fullName={me.full_name ?? ""} phone={me.phone ?? ""} />
      </Panel>
      <Panel title="Security" id="s-h">
        <ul className="list-disc space-y-2 pl-5 text-[15px] text-muted">
          <li>Your role cannot be changed from the website. Admin rights are granted or removed only by the project owner in the Supabase SQL Editor (<code>supabase/manual-admin-tasks.sql</code>).</li>
          <li>To change your password, log out and use <a href="/forgot-password" className="font-semibold text-brand hover:underline">Forgot password</a>.</li>
          <li>Use a strong, unique password. Admins can open tutors’ CNIC documents and parents’ contact details.</li>
        </ul>
        <div className="mt-5"><SignOutForm /></div>
      </Panel>
    </div>
  );
}
