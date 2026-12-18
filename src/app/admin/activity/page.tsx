import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader, EmptyState, LoadError, Pagination, fmtDateTime, tableWrap, td, th } from "@/components/admin/ui";
import { listAudit } from "@/lib/admin/data";
import { AUDIT_GROUPS, auditLabel, pageInfo, parsePage, pickParam } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Activity log" };

const GROUP_IDS = AUDIT_GROUPS.map((g) => g.id);
const targetHref = (type: string, id: string | null) =>
  !id ? null : type === "teacher" ? `/admin/teachers/${id}` : type === "user" ? `/admin/users/${id}` : type === "request" ? `/admin/requests/${id}` : null;

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const group = pickParam(sp.type, GROUP_IDS, null);
  const page = parsePage(sp.page);
  const { data, error } = await listAudit({ group, page });
  const info = pageInfo(data?.total ?? 0, page);

  return (
    <div className="space-y-6">
      <AdminHeader title="Activity log"
        intro="A permanent record of important admin actions: tutor decisions, account suspensions, request status changes and message updates. Records cannot be edited or deleted from the website." />

      <nav aria-label="Filter by type" className="flex flex-wrap gap-2">
        {[{ id: null, label: "All" }, ...AUDIT_GROUPS].map((g) => (
          <Link key={g.label} href={g.id ? `/admin/activity?type=${g.id}` : "/admin/activity"} aria-current={g.id === group ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${g.id === group ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-tint"}`}>{g.label}</Link>
        ))}
      </nav>

      {error ? <LoadError what="the activity log" /> : !data || data.rows.length === 0 ? (
        <EmptyState title="No activity recorded yet">Actions taken from now on will appear here.</EmptyState>
      ) : (
        <>
          <div className={tableWrap}>
            <table className="w-full min-w-[48rem] text-left text-[15px]">
              <caption className="sr-only">Admin activity</caption>
              <thead className="bg-tint text-sm"><tr>
                <th scope="col" className={th}>When</th><th scope="col" className={th}>Admin</th><th scope="col" className={th}>Action</th><th scope="col" className={th}>About</th>
              </tr></thead>
              <tbody>
                {data.rows.map((a) => {
                  const href = targetHref(a.target_type, a.target_id);
                  const note = typeof a.details?.note === "string" ? a.details.note : typeof a.details?.reason === "string" ? a.details.reason : null;
                  return (
                    <tr key={a.id} className="border-t border-line">
                      <td className={`${td} whitespace-nowrap text-sm text-muted`}>{fmtDateTime(a.created_at)}</td>
                      <td className={td}>{a.actor?.full_name ?? a.actor?.email ?? <span className="text-muted">Deleted admin</span>}</td>
                      <td className={td}><span className="font-semibold">{auditLabel(a.action)}</span><span className="block text-sm text-muted">{a.summary}</span>{note && <span className="block text-sm text-muted">“{note}”</span>}</td>
                      <td className={td}>{href ? <Link href={href} className="text-brand hover:underline">{a.target_label ?? "Open"}</Link> : a.target_label ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination info={info} path="/admin/activity" params={{ type: group }} noun="entries" />
        </>
      )}
    </div>
  );
}
