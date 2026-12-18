import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountStatusForm } from "@/components/admin/forms";
import { AccountPill, AdminHeader, LoadError, Panel, RolePill, fmtDate, fmtDateTime } from "@/components/admin/ui";
import { RequestStatusPill, ResponsePill } from "@/components/requests/status-pill";
import { StatusPill } from "@/components/teacher/status-pill";
import { loadUser } from "@/lib/admin/data";
import { isUuid } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";
import { areaOptions, classOptions, labelOf, subjectOptions } from "@/lib/reference";

export const metadata: Metadata = { title: "User" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { data, error } = await loadUser(id);
  if (error) return <div className="space-y-6"><AdminHeader title="User" back={{ href: "/admin/users", label: "Back to users" }} /><LoadError what="this user" /></div>;
  if (!data) notFound();

  const p = data.profile;
  const name = p.full_name ?? p.email ?? "Unnamed account";
  const im = data.impact;

  return (
    <div className="space-y-8">
      <AdminHeader title={name} back={{ href: "/admin/users", label: "Back to users" }}
        actions={p.role === "teacher" ? <Link href={`/admin/teachers/${p.id}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold hover:bg-tint">Tutor application</Link> : undefined} />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Account" id="a-h" actions={<span className="flex gap-2"><RolePill role={p.role} /><AccountPill status={p.account_status} /></span>}>
            <dl className="grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2">
              <div><dt className="font-semibold">Email</dt><dd className="break-all text-muted">{p.email ?? "—"}</dd></div>
              <div><dt className="font-semibold">Mobile</dt><dd className="text-muted">{p.phone ?? "—"}</dd></div>
              <div><dt className="font-semibold">Joined</dt><dd className="text-muted">{fmtDateTime(p.created_at)}</dd></div>
              <div><dt className="font-semibold">Last sign-in</dt><dd className="text-muted">{fmtDateTime(p.last_sign_in_at)}</dd></div>
              <div><dt className="font-semibold">Terms accepted</dt><dd className="text-muted">{fmtDate(p.terms_accepted_at)}</dd></div>
              {p.role === "parent" && <div><dt className="font-semibold">Area</dt><dd className="text-muted">{p.parent_area ? labelOf(areaOptions, p.parent_area) : "—"}</dd></div>}
              {data.teacher && <div><dt className="font-semibold">Tutor verification</dt><dd className="mt-1"><StatusPill status={data.teacher.verification_status} /></dd></div>}
            </dl>
            {p.account_status === "suspended" && (
              <p role="note" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-red-800">
                Suspended {fmtDateTime(p.suspended_at)}{p.suspended_by_name ? ` by ${p.suspended_by_name}` : ""}. Reason: {p.suspension_reason ?? "—"}
              </p>
            )}
          </Panel>

          {p.role === "parent" && (
            <Panel title={`Tuition requests (${data.requests.length})`} id="r-h">
              {data.requests.length === 0 ? <p className="text-muted">No requests yet.</p> : (
                <ul className="divide-y divide-line">
                  {data.requests.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div><Link href={`/admin/requests/${r.id}`} className="font-semibold hover:underline">{r.reference}</Link>
                        <p className="text-sm text-muted">{labelOf(classOptions, r.class_or_grade)} · {r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")} · {fmtDate(r.created_at)}</p></div>
                      <RequestStatusPill status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {p.role === "teacher" && (
            <Panel title={`Responses to requests (${data.responses.length})`} id="tr-h">
              {data.responses.length === 0 ? <p className="text-muted">No responses yet.</p> : (
                <ul className="divide-y divide-line">
                  {data.responses.map((r) => (
                    <li key={r.request_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <Link href={`/admin/requests/${r.request_id}`} className="font-semibold hover:underline">{r.reference}</Link>
                      <span className="flex flex-wrap gap-2"><ResponsePill status={r.status} /><RequestStatusPill status={r.request_status} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          <Panel title="Recent activity" id="act-h">
            {data.activity.length === 0 ? <p className="text-muted">No recorded activity.</p> : (
              <ol className="space-y-3">
                {data.activity.map((a, i) => <li key={i} className="text-[15px]"><p>{a.what.replace(/_/g, " ")}</p><p className="text-sm text-muted">{fmtDateTime(a.at)}</p></li>)}
              </ol>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title={p.account_status === "active" ? "Suspend account" : "Reactivate account"} id="s-h" className="border-2 border-brand">
            <AccountStatusForm userId={p.id} role={p.role} status={p.account_status} name={name} isSelf={p.id === me.id} />
          </Panel>

          <Panel title="Permanent deletion" id="d-h">
            <p className="text-[15px] text-muted">Deleting cannot be undone, so it is not a button here. Suspend first; delete only when there is a clear reason (for example, the person asked for their data to be removed).</p>
            <h3 className="mt-4 font-semibold">What would be deleted with this account</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-muted">
              <li>{im.requests} tuition request(s) and their private contact details{im.active_requests > 0 ? ` (${im.active_requests} still active)` : ""}</li>
              <li>{im.responses} tutor response(s), {im.qualifications} qualification record(s), {im.documents} document record(s)</li>
              <li>{im.notifications} notification(s)</li>
            </ul>
            {(im.active_requests > 0 || im.confirmed_as_tutor > 0) && (
              <p role="note" className="mt-3 rounded-xl bg-demo-bg px-4 py-3 text-sm text-demo-fg">
                This account has {im.active_requests + im.confirmed_as_tutor} active arrangement(s). Cancel or complete them in Tuition requests first, so the other side is notified.
              </p>
            )}
            <h3 className="mt-4 font-semibold">How to delete</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[15px] text-muted">
              <li>If this is a tutor: in Supabase → Storage, delete the folder <code className="break-all">{p.id}</code> in both <code>teacher-verification-documents</code> and <code>teacher-avatars</code> (files are not removed automatically).</li>
              <li>In Supabase → Authentication → Users, find <span className="break-all">{p.email ?? p.id}</span> and delete the user.</li>
              <li>The activity log keeps its records; your name on them is removed only if you delete an admin.</li>
            </ol>
            <p className="mt-3 text-sm text-muted">Full steps: <code>supabase/SETUP-PHASE5.md</code>, section “Deleting an account”.</p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
