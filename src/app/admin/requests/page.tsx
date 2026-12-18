import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader, EmptyState, FilterBar, LoadError, Pagination, fmtDate, tableWrap, td, th } from "@/components/admin/ui";
import { RequestStatusPill } from "@/components/requests/status-pill";
import { listRequests } from "@/lib/admin/data";
import { pageInfo, parsePage, parseSearch, pickParam } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";
import { formatPKR } from "@/lib/format";
import { areaOptions, classOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import { REQUEST_BASES, REQUEST_DAYS, REQUEST_MODES, REQUEST_STATUSES, REQUEST_STATUS_INFO, REQUEST_TIMES, labelIn } from "@/lib/requests/rules";

export const metadata: Metadata = { title: "Tuition requests" };

const STATUS_FILTERS = ["active", ...REQUEST_STATUSES] as const;
const MODES = ["home", "online", "either"] as const;
const SORTS = ["newest", "oldest", "updated"] as const;

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = parseSearch(sp.q);
  const status = pickParam(sp.status, STATUS_FILTERS, null);
  const mode = pickParam(sp.mode, MODES, null);
  const sort = pickParam(sp.sort, SORTS, "newest");
  const page = parsePage(sp.page);

  const { data, error } = await listRequests({ search: q, status, mode, sort, page });
  const info = pageInfo(data?.total ?? 0, page);

  return (
    <div className="space-y-6">
      <AdminHeader title="Tuition requests"
        intro="All requests from parents. Status changes follow the request workflow; admins can confirm for a selected tutor, reset a selection, complete or cancel. Every change is recorded." />

      <FilterBar action="/admin/requests" search={q} searchLabel="Search requests" placeholder="Reference, parent or student name, subject, area"
        selects={[
          { name: "status", label: "Status", value: status ?? "", options: [{ id: "", label: "All statuses" }, { id: "active", label: "All active" }, ...REQUEST_STATUSES.map((s) => ({ id: s, label: REQUEST_STATUS_INFO[s].label }))] },
          { name: "mode", label: "Teaching mode", value: mode ?? "", options: [{ id: "", label: "Any mode" }, ...REQUEST_MODES] },
          { name: "sort", label: "Sort", value: sort, options: [{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Oldest first" }, { id: "updated", label: "Recently updated" }] },
        ]} />

      {error ? <LoadError what="requests" /> : !data || data.rows.length === 0 ? (
        <EmptyState title={q || status || mode ? "No requests match these filters" : "No tuition requests yet"} />
      ) : (
        <>
          <div className={tableWrap}>
            <table className="w-full min-w-[64rem] text-left text-[15px]">
              <caption className="sr-only">Tuition requests</caption>
              <thead className="bg-tint text-sm"><tr>
                {["Request", "Parent", "Class, board and subjects", "Mode and area", "Schedule", "Budget", "Tutors", "Status"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
              </tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className={td}><Link href={`/admin/requests/${r.id}`} className="font-semibold text-brand hover:underline">{r.reference}</Link><span className="block text-sm text-muted">{fmtDate(r.created_at)}</span></td>
                    <td className={td}>{r.parent_name ? <Link href={`/admin/users/${r.parent_id}`} className="hover:underline">{r.parent_name}</Link> : "—"}</td>
                    <td className={td}>{labelOf(classOptions, r.class_or_grade)} · {labelOf(curriculumOptions, r.curriculum)}<span className="block text-sm text-muted">{r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}</span></td>
                    <td className={td}>{labelIn(REQUEST_MODES, r.preferred_mode)}<span className="block text-sm text-muted">{r.preferred_areas.map((a) => labelOf(areaOptions, a)).join(", ") || "—"}</span></td>
                    <td className={`${td} text-sm text-muted`}>{r.preferred_days.map((d) => labelIn(REQUEST_DAYS, d)).join(", ")}<span className="block">{r.preferred_time_slots.map((t) => labelIn(REQUEST_TIMES, t).split(" (")[0]).join(", ")}</span></td>
                    <td className={`${td} text-sm`}>{r.budget_min ? `${formatPKR(r.budget_min)}–` : "Up to "}{formatPKR(r.budget_max)}<span className="block text-muted">{labelIn(REQUEST_BASES, r.budget_basis)}</span></td>
                    <td className={`${td} tabular-nums`}>{r.interested_count}</td>
                    <td className={td}><RequestStatusPill status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination info={info} path="/admin/requests" params={{ q, status, mode, sort: sort === "newest" ? null : sort }} noun="requests" />
        </>
      )}
    </div>
  );
}
