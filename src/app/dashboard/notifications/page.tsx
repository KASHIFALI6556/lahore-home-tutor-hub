import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { MarkReadButton } from "@/components/requests/mark-read-button";
import { NotificationList } from "@/components/requests/notification-list";
import { Container } from "@/components/ui/container";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth/session";
import { dashboardPathFor } from "@/lib/auth/types";
import { getNotifications } from "@/lib/requests/data";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };

export default async function NotificationsPage() {
  if (!(await getCurrentUser())) redirect("/login");
  const profile = await getCurrentProfile();
  if (!profile) redirect("/dashboard");
  const items = await getNotifications(50);
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <>
      <PageHero title="Notifications" crumb="Notifications" />
      <Container className="max-w-2xl space-y-5 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={dashboardPathFor(profile.role)} className="font-semibold text-brand hover:underline">← Back to dashboard</Link>
          {unread > 0 && <MarkReadButton />}
        </div>
        <NotificationList items={items} empty="No notifications yet. Updates about your requests and responses appear here." />
        <p className="text-sm text-muted">Notifications appear on the website only. Email, SMS and WhatsApp alerts are not set up.</p>
      </Container>
    </>
  );
}
