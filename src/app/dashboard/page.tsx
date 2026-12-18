import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHero } from "@/components/sections/page-hero";
import { SignOutForm } from "@/components/layout/sign-out-form";
import { Container } from "@/components/ui/container";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth/session";
import { dashboardPathFor } from "@/lib/auth/types";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

/** Sends each person to the dashboard for their role. */
export default async function DashboardIndex() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = await getCurrentProfile();
  if (profile?.account_status === "suspended") redirect("/account-suspended");
  if (profile) redirect(dashboardPathFor(profile.role));

  // Logged in, but no profile row: the database setup has not been run (or the signup trigger failed).
  return (
    <>
      <PageHero title="Account setup incomplete" crumb="Dashboard" />
      <Container className="max-w-xl space-y-5 py-12">
        <p role="alert" className="rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">
          You are logged in, but your profile could not be found. If you are the site owner, make sure all SQL files in <code>supabase/migrations</code> were run. Otherwise, please contact us.
        </p>
        <SignOutForm />
      </Container>
    </>
  );
}
