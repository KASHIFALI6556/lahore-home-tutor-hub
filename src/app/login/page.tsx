import type { Metadata } from "next";
import { LoginForm } from "@/components/forms/login-form";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { safeNextPath } from "@/lib/auth/validation";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LoginPage({ searchParams }: { searchParams: Promise<Raw> }) {
  const sp = await searchParams;
  const error = first(sp.error);
  const next = safeNextPath(first(sp.next));
  return (
    <>
      <PageHero title="Log in" crumb="Log in" />
      <Container className="max-w-xl py-12">
        {error === "link" && <p role="alert" className="mb-6 rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">That link is invalid or has expired. If you just verified your email, log in below. Otherwise, request a new link.</p>}
        {error === "setup" && <p role="alert" className="mb-6 rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">Accounts are not set up on this site yet.</p>}
        {isSupabaseConfigured() ? (
          <LoginForm next={next} />
        ) : (
          <div role="status" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 className="text-2xl">Log in is not available yet</h2>
            <p className="mt-2 text-muted">Accounts have not been connected on this site. You can still browse tutors and read how the service works.</p>
          </div>
        )}
      </Container>
    </>
  );
}
