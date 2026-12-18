import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader, BarList, LoadError, Panel, th, td } from "@/components/admin/ui";
import { loadReportStats } from "@/lib/admin/data";
import { countsInOrder, monthLabel, pickParam } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";
import { areaOptions, classOptions, labelOf, subjectOptions } from "@/lib/reference";
import { REQUEST_MODES, REQUEST_STATUSES, REQUEST_STATUS_INFO, labelIn } from "@/lib/requests/rules";
import { STATUS_INFO, VERIFICATION_STATUSES } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Reports" };

const RANGES = ["6", "12", "24"] as const;

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin");
  const range = pickParam((await searchParams).months, RANGES, "12");
  const { data, error } = await loadReportStats(Number(range));

  const rangeNav = (
    <nav aria-label="Time range" className="flex gap-2">
      {RANGES.map((r) => (
        <Link key={r} href={r === "12" ? "/admin/reports" : `/admin/reports?months=${r}`} aria-current={r === range ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold ${r === range ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-tint"}`}>
          {r} months
        </Link>
      ))}
    </nav>
  );

  if (error || !data) return <div className="space-y-6"><AdminHeader title="Reports" actions={rangeNav} /><LoadError what="reports" /></div>;

  const months = data.by_month ?? [];
  const totals = months.reduce((a, m) => ({ parents: a.parents + m.parents, teachers: a.teachers + m.teachers, requests: a.requests + m.requests }), { parents: 0, teachers: 0, requests: 0 });

  return (
    <div className="space-y-8">
      <AdminHeader title="Reports" intro="Counts from the live database (Lahore time). Revenue and payments are not tracked yet, so they are not shown." actions={rangeNav} />

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Tutor registrations" id="tr-h">
          <p className="mb-3 text-sm text-muted">{totals.teachers} in the last {data.months} months</p>
          <BarList caption="Tutor registrations by month" rows={months.map((m) => ({ label: monthLabel(m.month), value: m.teachers }))} emptyText="No tutor registrations in this period." />
        </Panel>
        <Panel title="Parent registrations" id="pr-h">
          <p className="mb-3 text-sm text-muted">{totals.parents} in the last {data.months} months</p>
          <BarList caption="Parent registrations by month" rows={months.map((m) => ({ label: monthLabel(m.month), value: m.parents }))} emptyText="No parent registrations in this period." />
        </Panel>
        <Panel title="Tuition requests" id="rq-h">
          <p className="mb-3 text-sm text-muted">{totals.requests} in the last {data.months} months</p>
          <BarList caption="Tuition requests by month" rows={months.map((m) => ({ label: monthLabel(m.month), value: m.requests }))} emptyText="No requests in this period." />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Tutor verification status" id="vs-h">
          <BarList caption="Tutor profiles by verification status" rows={countsInOrder(data.verification, VERIFICATION_STATUSES).map((x) => ({ label: STATUS_INFO[x.id].label, value: x.count }))} emptyText="No tutor profiles yet." />
        </Panel>
        <Panel title="Requests by status" id="rs-h">
          <BarList caption="Tuition requests by status" rows={countsInOrder(data.request_status, REQUEST_STATUSES).map((x) => ({ label: REQUEST_STATUS_INFO[x.id].label, value: x.count }))} emptyText="No requests yet." />
        </Panel>
        <Panel title="Most requested subjects" id="ms-h">
          <BarList caption="Most requested subjects (all time)" rows={data.top_subjects.map((x) => ({ label: labelOf(subjectOptions, x.id), value: x.count }))} emptyText="No requests yet." />
        </Panel>
        <Panel title="Requests by area" id="ra-h">
          <p className="mb-3 text-sm text-muted">Home tuition areas parents chose (a request can list up to 5). Online-only requests have no area.</p>
          <BarList caption="Requests by teaching area (all time)" rows={data.top_areas.map((x) => ({ label: labelOf(areaOptions, x.id), value: x.count }))} emptyText="No home tuition requests yet." />
        </Panel>
        <Panel title="Requests by class" id="rc-h">
          <BarList caption="Requests by class (all time)" rows={data.top_classes.map((x) => ({ label: labelOf(classOptions, x.id), value: x.count }))} emptyText="No requests yet." />
        </Panel>
        <Panel title="Requests by teaching mode" id="rm-h">
          <BarList caption="Requests by teaching mode (all time)" rows={countsInOrder(data.request_modes, ["home", "online", "either"] as const).map((x) => ({ label: labelIn(REQUEST_MODES, x.id), value: x.count }))} emptyText="No requests yet." />
        </Panel>
      </div>

      <Panel title="Monthly table" id="mt-h">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-[15px]">
            <caption className="sr-only">Registrations and requests by month</caption>
            <thead className="bg-tint text-sm"><tr><th scope="col" className={th}>Month</th><th scope="col" className={`${th} text-right`}>Parents</th><th scope="col" className={`${th} text-right`}>Tutors</th><th scope="col" className={`${th} text-right`}>Requests</th></tr></thead>
            <tbody>
              {[...months].reverse().map((m) => (
                <tr key={m.month} className="border-t border-line">
                  <th scope="row" className={`${td} font-normal`}>{monthLabel(m.month)}</th>
                  <td className={`${td} text-right tabular-nums`}>{m.parents}</td>
                  <td className={`${td} text-right tabular-nums`}>{m.teachers}</td>
                  <td className={`${td} text-right tabular-nums`}>{m.requests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">Registrations are counted by each account’s current role, so an account later made an admin is not counted as a parent.</p>
      </Panel>
    </div>
  );
}
