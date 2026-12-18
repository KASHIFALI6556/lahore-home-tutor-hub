import type { Metadata } from "next";
import Link from "next/link";
import { AccountPill, AdminHeader, EmptyState, FilterBar, LoadError, Pagination, fmtDate, tableWrap, td, th } from "@/components/admin/ui";
import { StatusPill } from "@/components/teacher/status-pill";
import { listTeachers } from "@/lib/admin/data";
import { ACCOUNT_STATUSES, ACCOUNT_STATUS_LABEL, pageInfo, parsePage, parseSearch, pickParam } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";
import { areaOptions, labelOf, subjectOptions } from "@/lib/reference";
import { STATUS_INFO, VERIFICATION_STATUSES } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Tutors and verification" };

const STATUS_FILTERS = ["queue", "all", ...VERIFICATION_STATUSES] as const;
const SORTS = ["queue", "newest", "oldest", "name"] as const;

export default async function AdminTeachersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = parseSearch(sp.q);
  const status = pickParam(sp.status ?? sp.filter, STATUS_FILTERS, "queue");
  const account = pickParam(sp.account, ACCOUNT_STATUSES, null);
  const sort = pickParam(sp.sort, SORTS, status === "queue" ? "queue" : "newest");
  const page = parsePage(sp.page);

  const { data, error } = await listTeachers({ search: q, status, account, sort, page });
  const info = pageInfo(data?.total ?? 0, page);
  const params = { q, status: status === "queue" ? null : status, account, sort: sort === (status === "queue" ? "queue" : "newest") ? null : sort };

  return (
    <div className="space-y-6">
      <AdminHeader title="Tutors and verification"
        intro="Review applications, check private documents and manage tutor accounts. Only approved and active tutors appear on the public website." />

      <FilterBar action="/admin/teachers" search={q} searchLabel="Search tutors" placeholder="Name, email, phone, subject, area, qualification"
        selects={[
          { name: "status", label: "Verification", value: status, options: [{ id: "queue", label: "Needs review" }, { id: "all", label: "All statuses" }, ...VERIFICATION_STATUSES.map((s) => ({ id: s, label: STATUS_INFO[s].label }))] },
          { name: "account", label: "Account", value: account ?? "", options: [{ id: "", label: "Any" }, ...ACCOUNT_STATUSES.map((s) => ({ id: s, label: ACCOUNT_STATUS_LABEL[s] }))] },
          { name: "sort", label: "Sort", value: sort, options: [{ id: "queue", label: "Oldest submission first" }, { id: "newest", label: "Newest account" }, { id: "oldest", label: "Oldest account" }, { id: "name", label: "Name A–Z" }] },
        ]} />

      {error ? <LoadError what="tutors" /> : !data || data.rows.length === 0 ? (
        <EmptyState title={q || account || status !== "queue" ? "No tutors match these filters" : "No applications waiting for review"}>
          {status === "queue" && !q && <p>Nothing to do right now. <Link href="/admin/teachers?status=all" className="font-semibold text-brand hover:underline">See all tutors</Link></p>}
        </EmptyState>
      ) : (
        <>
          <div className={tableWrap}>
            <table className="w-full min-w-[52rem] text-left text-[15px]">
              <caption className="sr-only">Tutors</caption>
              <thead className="bg-tint text-sm"><tr>
                <th scope="col" className={th}>Tutor</th><th scope="col" className={th}>Subjects and area</th>
                <th scope="col" className={th}>Verification</th><th scope="col" className={th}>Account</th>
                <th scope="col" className={th}>Submitted</th><th scope="col" className={th}><span className="sr-only">Open</span></th>
              </tr></thead>
              <tbody>
                {data.rows.map((t) => {
                  const name = t.full_name ?? t.display_name ?? "Unnamed";
                  return (
                    <tr key={t.id} className="border-t border-line">
                      <td className={td}><span className="font-semibold">{name}</span><span className="block break-all text-sm text-muted">{t.email}</span>{t.phone && <span className="block text-sm text-muted">{t.phone}</span>}</td>
                      <td className={td}>
                        <span className="text-sm">{t.subjects.slice(0, 4).map((s) => labelOf(subjectOptions, s)).join(", ") || "—"}{t.subjects.length > 4 ? ` +${t.subjects.length - 4}` : ""}</span>
                        <span className="block text-sm text-muted">{t.area ? labelOf(areaOptions, t.area) : "—"}{t.experience_years !== null ? ` · ${t.experience_years} yrs` : ""}</span>
                      </td>
                      <td className={td}><StatusPill status={t.verification_status} /></td>
                      <td className={td}><AccountPill status={t.account_status} /></td>
                      <td className={`${td} text-muted`}>{fmtDate(t.submitted_at)}</td>
                      <td className={`${td} text-right`}><Link href={`/admin/teachers/${t.id}`} className="font-semibold text-brand hover:underline">Review<span className="sr-only"> {name}</span></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination info={info} path="/admin/teachers" params={params} noun="tutors" />
        </>
      )}
    </div>
  );
}
