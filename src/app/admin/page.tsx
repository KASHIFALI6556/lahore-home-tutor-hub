import type { Metadata } from "next";
import Link from "next/link";
import { AccountPill, AdminHeader, EmptyState, LoadError, Panel, RolePill, StatCard, fmtDate, td, th } from "@/components/admin/ui";
import { RequestStatusPill } from "@/components/requests/status-pill";
import { loadDashboardStats } from "@/lib/admin/data";
import { requireRole } from "@/lib/auth/session";
import { classOptions, labelOf, subjectOptions } from "@/lib/reference";
import { REQUEST_STATUSES, REQUEST_STATUS_INFO } from "@/lib/requests/rules";
import { STATUS_INFO, VERIFICATION_STATUSES } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  await requireRole("admin");
  const { data, error } = await loadDashboardStats();

  if (error || !data) {
    return (
      <div className="space-y-6">
        <AdminHeader title="Admin overview" />
        <LoadError what="the dashboard statistics" />
      </div>
    );
  }

  const tv = (s: string) => Number(data.teachers_by_status[s] ?? 0);
  const rv = (s: string) => Number(data.requests_by_status[s] ?? 0);
  const waiting = tv("submitted") + tv("under_review");
  const newMessages = Number(data.messages_by_status.new ?? 0);

  return (
    <div className="space-y-8">
      <AdminHeader title="Admin overview" intro="Live numbers from the database. Every figure links to the list behind it." />

      {(waiting > 0 || newMessages > 0) && (
        <div className="flex flex-wrap gap-3" role="note">
          {waiting > 0 && <Link href="/admin/teachers" className="rounded-xl bg-demo-bg px-4 py-3 font-semibold text-demo-fg hover:underline">{waiting} tutor application{waiting === 1 ? "" : "s"} waiting for review →</Link>}
          {newMessages > 0 && <Link href="/admin/messages?status=new" className="rounded-xl bg-demo-bg px-4 py-3 font-semibold text-demo-fg hover:underline">{newMessages} new contact message{newMessages === 1 ? "" : "s"} →</Link>}
        </div>
      )}

      <section aria-labelledby="acc-h">
        <h2 id="acc-h" className="text-2xl">Accounts</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Registered users" value={data.users.total} hint={`${data.users.new_7_days} new this week`} href="/admin/users" />
          <StatCard label="Parents" value={data.users.parents} href="/admin/users?role=parent" />
          <StatCard label="Tutors" value={data.users.teachers} href="/admin/teachers?status=all" />
          <StatCard label="Admins" value={data.users.admins} href="/admin/users?role=admin" />
          <StatCard label="Suspended accounts" value={data.users.suspended} href="/admin/users?status=suspended" />
        </div>
      </section>

      <section aria-labelledby="ver-h">
        <h2 id="ver-h" className="text-2xl">Tutor verification</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Waiting for review" value={waiting} hint={`${tv("submitted")} submitted, ${tv("under_review")} under review`} href="/admin/teachers" />
          <StatCard label="Approved" value={tv("approved")} hint={data.teachers_suspended > 0 ? `${data.teachers_suspended} tutor account(s) suspended` : undefined} href="/admin/teachers?status=approved" />
          <StatCard label="Rejected" value={tv("rejected")} href="/admin/teachers?status=rejected" />
          <StatCard label="Changes requested / draft" value={`${tv("resubmission_required")} / ${tv("draft")}`} href="/admin/teachers?status=all" />
        </div>
      </section>

      <section aria-labelledby="req-h">
        <h2 id="req-h" className="text-2xl">Tuition requests <span className="font-sans text-base font-normal text-muted">({data.requests_total} total, {data.requests_new_7_days} this week)</span></h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {REQUEST_STATUSES.map((s) => (
            <StatCard key={s} label={REQUEST_STATUS_INFO[s].label} value={rv(s)} href={`/admin/requests?status=${s}`} />
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">Open = waiting for tutors · Tutor selected = matched, waiting for the tutor · Confirmed = in progress.</p>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Recent registrations" id="ru-h" actions={<Link href="/admin/users" className="text-sm font-semibold text-brand hover:underline">All users</Link>}>
          {data.recent_users.length === 0 ? <EmptyState title="No registrations yet" /> : (
            <ul className="divide-y divide-line">
              {data.recent_users.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <Link href={`/admin/users/${u.id}`} className="font-semibold hover:underline">{u.full_name ?? "Unnamed account"}</Link>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
                    <RolePill role={u.role} />{u.account_status === "suspended" && <AccountPill status={u.account_status} />}{fmtDate(u.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent tuition requests" id="rr-h" actions={<Link href="/admin/requests" className="text-sm font-semibold text-brand hover:underline">All requests</Link>}>
          {data.recent_requests.length === 0 ? <EmptyState title="No requests yet" /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-[15px]">
                <caption className="sr-only">Recent tuition requests</caption>
                <thead className="text-sm text-muted"><tr><th scope="col" className={th}>Request</th><th scope="col" className={th}>Class and subjects</th><th scope="col" className={th}>Status</th></tr></thead>
                <tbody>
                  {data.recent_requests.map((r) => (
                    <tr key={r.id} className="border-t border-line">
                      <td className={td}><Link href={`/admin/requests/${r.id}`} className="font-semibold hover:underline">{r.reference}</Link><span className="block text-sm text-muted">{fmtDate(r.created_at)}</span></td>
                      <td className={td}>{labelOf(classOptions, r.class_or_grade)}<span className="block text-sm text-muted">{r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}</span></td>
                      <td className={td}><RequestStatusPill status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Tutor profiles by status" id="tps-h">
        <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {VERIFICATION_STATUSES.map((s) => (
            <div key={s} className="rounded-xl bg-tint p-3"><dt className="text-sm text-muted">{STATUS_INFO[s].label}</dt><dd className="font-serif text-2xl font-semibold tabular-nums">{tv(s)}</dd></div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
