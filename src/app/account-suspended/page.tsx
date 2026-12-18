import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutForm } from "@/components/layout/sign-out-form";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth/session";
import { dashboardPathFor } from "@/lib/auth/types";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Where suspended people land. The database blocks their changes regardless of this page. */
export default async function AccountSuspendedPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = await getCurrentProfile();
  if (profile && profile.account_status !== "suspended") redirect(dashboardPathFor(profile.role));

  return (
    <>
      <PageHero title="Your account is suspended" crumb="Account" />
      <Container className="max-w-2xl space-y-6 py-12">
        <div role="alert" className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <p>While your account is suspended you cannot create or change requests, respond to tuition requests or edit your profile. Your information has not been deleted.</p>
          {profile?.suspension_reason && (
            <div className="mt-4 rounded-xl bg-tint px-4 py-3">
              <p className="text-sm font-semibold">Reason given by our team</p>
              <p className="mt-1 whitespace-pre-line">{profile.suspension_reason}</p>
            </div>
          )}
          <p className="mt-4">If you think this is a mistake, please <Link href="/contact" className="font-semibold text-brand hover:underline">contact us</Link>.</p>
        </div>
        <SignOutForm />
      </Container>
    </>
  );
}
