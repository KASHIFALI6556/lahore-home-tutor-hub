import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { SignOutForm } from "@/components/layout/sign-out-form";
import { NotificationList } from "@/components/requests/notification-list";
import { RequestStatusPill } from "@/components/requests/status-pill";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { classOptions, labelOf, subjectOptions } from "@/lib/reference";
import { countUnread, getNotifications, listMyRequests } from "@/lib/requests/data";

export const metadata: Metadata = { title: "Parent dashboard", robots: { index: false, follow: false } };

export default async function ParentDashboard() {
  const profile = await requireRole("parent");
  const [{ rows, failed }, notes, unread] = await Promise.all([listMyRequests(), getNotifications(5), countUnread()]);

  const stats = [
    ["Total requests", rows.length],
    ["Open (waiting for tutors)", rows.filter((r) => r.status === "submitted").length],
    ["With tutor responses", rows.filter((r) => r.status === "responses_received").length],
    ["Active or confirmed", rows.filter((r) => r.status === "tutor_selected" || r.status === "confirmed").length],
  ] as const;

  return (
    <>
      <PageHero title={`Welcome, ${profile.full_name ?? "parent"}`} crumb="Parent dashboard" />
      <Container className="space-y-10 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <ButtonLink href="/dashboard/parent/requests/new">Create a tuition request</ButtonLink>
          <div className="flex flex-wrap items-center gap-4 text-[15px] font-semibold">
            <Link href="/dashboard/notifications" className="text-brand hover:underline">Notifications{unread > 0 ? ` (${unread} new)` : ""}</Link>
            <Link href="/dashboard/parent/settings" className="text-brand hover:underline">Profile settings</Link>
          </div>
        </div>

        {failed && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">We could not load your requests. Please refresh the page. If this keeps happening, make sure the Phase 4 SQL files were run.</p>}

        <section aria-label="Summary">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map(([label, n]) => (
              <div key={label} className="rounded-2xl border border-line bg-white p-5 shadow-card"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 font-serif text-3xl font-semibold">{n}</dd></div>
            ))}
          </dl>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <section aria-labelledby="req-h">
            <h2 id="req-h" className="text-2xl">Your requests</h2>
            {rows.length === 0 && !failed ? (
              <div className="mt-4 rounded-2xl bg-tint p-8 text-center">
                <p className="text-lg font-semibold">You have not created a request yet.</p>
                <p className="mt-1 text-muted">Tell us about your child’s class and subjects, and we will show approved tutors who match.</p>
                <ButtonLink href="/dashboard/parent/requests/new" className="mt-4">Create your first request</ButtonLink>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Link href={`/dashboard/parent/requests/${r.id}`} className="block rounded-2xl border border-line bg-white p-5 shadow-card hover:bg-tint">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{labelOf(classOptions, r.class_or_grade)} · {r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}</span>
                        <RequestStatusPill status={r.status} />
                      </span>
                      <span className="mt-1 block text-sm text-muted">Request {r.reference} · created {formatDate(r.created_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="space-y-6">
            <section aria-labelledby="act-h">
              <h2 id="act-h" className="text-2xl">Recent activity</h2>
              <div className="mt-4"><NotificationList items={notes} empty="Nothing yet. Updates about your requests appear here." /></div>
              {notes.length > 0 && <p className="mt-2"><Link href="/dashboard/notifications" className="text-sm font-semibold text-brand hover:underline">See all notifications</Link></p>}
              <p className="mt-3 text-xs text-muted">Notifications appear here on the website only. Email, SMS and WhatsApp alerts are not set up.</p>
            </section>
            <SignOutForm />
          </aside>
        </div>
      </Container>
    </>
  );
}
