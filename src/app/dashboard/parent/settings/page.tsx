import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { SignOutForm } from "@/components/layout/sign-out-form";
import { ParentSettingsForm } from "@/components/requests/parent-settings-form";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile settings", robots: { index: false, follow: false } };

export default async function ParentSettingsPage() {
  const profile = await requireRole("parent");
  const supabase = await createClient();
  const { data } = await supabase.from("parent_profiles").select("area").eq("id", profile.id).maybeSingle();
  return (
    <>
      <PageHero title="Profile settings" crumb="Settings" />
      <Container className="max-w-xl space-y-6 py-10">
        <p><Link href="/dashboard/parent" className="font-semibold text-brand hover:underline">← Back to dashboard</Link></p>
        <ParentSettingsForm email={profile.email ?? ""} fullName={profile.full_name ?? ""} phone={profile.phone ?? ""} area={(data as { area: string | null } | null)?.area ?? ""} />
        <SignOutForm />
      </Container>
    </>
  );
}
