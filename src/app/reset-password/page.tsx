import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/forms/reset-password-form";
import { PageHero } from "@/components/sections/page-hero";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage() {
  // Arrives here from the email link, which signs the person in for this one purpose.
  const user = await getCurrentUser();
  return (
    <>
      <PageHero title="Choose a new password" crumb="New password" />
      <Container className="max-w-xl py-12">
        {user ? (
          <ResetPasswordForm />
        ) : (
          <div role="alert" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 className="text-2xl">This link has expired</h2>
            <p className="mt-2 text-muted">Reset links work once and for a short time. Please request a new one.</p>
            <ButtonLink href="/forgot-password" className="mt-5">Request a new link</ButtonLink>
          </div>
        )}
      </Container>
    </>
  );
}
