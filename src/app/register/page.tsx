import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms/register-form";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import type { SignupRole } from "@/lib/auth/types";
import { areaOptions } from "@/lib/reference";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Register", robots: { index: false, follow: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const r = Array.isArray(sp.role) ? sp.role[0] : sp.role;
  const defaultRole: SignupRole = r === "teacher" ? "teacher" : "parent";
  return (
    <>
      <PageHero title="Create an account" intro="Parents and tutors register here. We will email you a link to verify your address." crumb="Register" />
      <Container className="max-w-2xl py-12">
        {isSupabaseConfigured() ? (
          <RegisterForm defaultRole={defaultRole} areas={areaOptions} />
        ) : (
          <div role="status" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 className="text-2xl">Registration is not available yet</h2>
            <p className="mt-2 text-muted">Accounts have not been connected on this site yet.</p>
          </div>
        )}
        <p className="mt-6 text-sm text-muted">Tutors: registering creates your account only. Your public profile is listed after our team reviews and approves it.</p>
      </Container>
    </>
  );
}
