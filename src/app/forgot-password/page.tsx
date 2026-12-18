import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const expired = (Array.isArray(sp.error) ? sp.error[0] : sp.error) === "link";
  return (
    <>
      <PageHero title="Reset your password" intro="Enter your email and we will send you a link to choose a new password." crumb="Reset password" />
      <Container className="max-w-xl py-12">
        {expired && <p role="alert" className="mb-6 rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">That reset link is invalid or has expired. Request a new one below.</p>}
        {isSupabaseConfigured() ? <ForgotPasswordForm /> : <p className="text-muted">Accounts have not been connected on this site yet.</p>}
      </Container>
    </>
  );
}
