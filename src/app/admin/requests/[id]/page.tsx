import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RequestActionsForm } from "@/components/admin/forms";
import { AccountPill, AdminHeader, LoadError, Panel, fmtDateTime } from "@/components/admin/ui";
import { RequestStatusPill, ResponsePill } from "@/components/requests/status-pill";
import { StatusPill } from "@/components/teacher/status-pill";
import { loadMatches, loadRequest } from "@/lib/admin/data";
import { isUuid } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/session";
import { formatPKR } from "@/lib/format";
import { areaOptions, classOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import {
  CONTACT_METHODS, GENDER_PREFS, REQUEST_BASES, REQUEST_DAYS, REQUEST_MODES, REQUEST_STATUS_INFO, REQUEST_TIMES,
  isOpenStatus, isRequestStatus, labelIn, rankMatches, scoreMatch,
} from "@/lib/requests/rules";

export const metadata: Metadata = { title: "Request" };

const statusName = (s: string | null) => (s && isRequestStatus(s) ? REQUEST_STATUS_INFO[s].label : s ? s.replace(/_/g, " ") : "New");

export default async function AdminRequestPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { data, error } = await loadRequest(id);
  if (error) return <div className="space-y-6"><AdminHeader title="Request" back={{ href: "/admin/requests", label: "Back to requests" }} /><LoadError what="this request" /></div>;
  if (!data) notFound();

  const r = data.request;
  const pv = data.private;
  const open = isOpenStatus(r.status);
  const matches = open ? await loadMatches(id) : { data: [], error: false as const };
  const ranked = rankMatches(matches.data ?? []);

  return (
    <div className="space-y-8">
      <AdminHeader title={`Request ${r.reference}`} back={{ href: "/admin/requests", label: "Back to requests" }}
        intro={`Created ${fmtDateTime(r.created_at)} · Last change ${fmtDateTime(r.updated_at)}`}
        actions={<RequestStatusPill status={r.status} />} />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Requirements" id="rq-h">
            <dl className="grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2">
              <div><dt className="font-semibold">Class</dt><dd className="text-muted">{labelOf(classOptions, r.class_or_grade)}</dd></div>
              <div><dt className="font-semibold">Curriculum or board</dt><dd className="text-muted">{labelOf(curriculumOptions, r.curriculum)}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold">Subjects</dt><dd className="text-muted">{r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}</dd></div>
              <div><dt className="font-semibold">Teaching mode</dt><dd className="text-muted">{labelIn(REQUEST_MODES, r.preferred_mode)}</dd></div>
              <div><dt className="font-semibold">Areas</dt><dd className="text-muted">{r.preferred_areas.map((a) => labelOf(areaOptions, a)).join(", ") || "—"}</dd></div>
              <div><dt className="font-semibold">Days</dt><dd className="text-muted">{r.preferred_days.map((d) => labelIn(REQUEST_DAYS, d)).join(", ")}</dd></div>
              <div><dt className="font-semibold">Times</dt><dd className="text-muted">{r.preferred_time_slots.map((t) => labelIn(REQUEST_TIMES, t)).join(", ")}</dd></div>
              <div><dt className="font-semibold">Budget</dt><dd className="text-muted">{r.budget_min ? `${formatPKR(r.budget_min)} – ` : "Up to "}{formatPKR(r.budget_max)} {labelIn(REQUEST_BASES, r.budget_basis)}</dd></div>
              <div><dt className="font-semibold">Tutor gender preference</dt><dd className="text-muted">{labelIn(GENDER_PREFS, r.preferred_tutor_gender ?? "")}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold">Learning goals</dt><dd className="whitespace-pre-line text-muted">{r.learning_goals || "—"}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold">Other requirements</dt><dd className="whitespace-pre-line text-muted">{r.additional_requirements || "—"}</dd></div>
            </dl>
          </Panel>

          <Panel title={`Tutor responses (${data.responses.length})`} id="rs-h">
            {data.responses.length === 0 ? <p className="text-muted">No tutor has responded or been invited yet.</p> : (
              <ul className="divide-y divide-line">
                {data.responses.map((x) => {
                  const m = scoreMatch(x.flags);
                  return (
                    <li key={x.teacher_id} className="space-y-1 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={`/admin/teachers/${x.teacher_id}`} className="font-semibold hover:underline">{x.display_name ?? "Tutor"}</Link>
                        <span className="flex flex-wrap items-center gap-2">
                          <ResponsePill status={x.status} />
                          {x.verification_status !== "approved" && <StatusPill status={x.verification_status} />}
                          {x.account_status === "suspended" && <AccountPill status="suspended" />}
                        </span>
                      </div>
                      <p className="text-sm text-muted">{x.initiated_by === "parent" ? "Invited by the parent" : "Responded"} · {fmtDateTime(x.updated_at)} · match {m.score}/100</p>
                      {x.message && <p className="text-[15px]">“{x.message}”</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {open && (
            <Panel title="Potential matches" id="pm-h">
              <p className="mb-3 text-sm text-muted">Approved, active tutors who meet the subject, class, curriculum, mode and gender rules. Read-only: tutors are never assigned automatically. The parent invites or selects; tutors respond.</p>
              {matches.error ? <LoadError what="matches" /> : ranked.length === 0 ? <p className="text-muted">No approved tutor matches this request yet.</p> : (
                <ul className="divide-y divide-line">
                  {ranked.slice(0, 15).map((t) => (
                    <li key={t.slug} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={`/tutors/${t.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">{t.display_name ?? "Tutor"}<span className="sr-only"> (opens public profile in a new tab)</span></Link>
                        <span className="font-semibold tabular-nums">{t.match.score}/100</span>
                      </div>
                      <p className="text-sm text-muted">{t.experience_years !== null ? `${t.experience_years} yrs experience · ` : ""}{t.fee_amount && t.fee_basis ? `${formatPKR(t.fee_amount)} ${labelIn(REQUEST_BASES, t.fee_basis)}` : "Fee not shown"}{t.response_status ? ` · already ${t.response_status.replace(/_/g, " ")}` : ""}</p>
                      {t.match.cautions.length > 0 && <p className="text-sm text-demo-fg">{t.match.cautions.join(" · ")}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          <Panel title="Status history" id="h-h">
            {data.events.length === 0 ? <p className="text-muted">No history recorded.</p> : (
              <ol className="space-y-4">
                {data.events.map((e) => (
                  <li key={e.id} className="border-l-2 border-line pl-4 text-[15px]">
                    <p className="font-semibold">{statusName(e.from_status)} → {statusName(e.to_status)}</p>
                    <p className="text-sm text-muted">{fmtDateTime(e.created_at)} · by {e.actor_role === "system" ? "the system" : `${e.actor_role}${e.actor_name ? ` (${e.actor_name})` : ""}`}</p>
                    {e.note && <p className="mt-1 text-muted">{e.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Admin actions" id="aa-h" className="border-2 border-brand">
            <p className="mb-4 text-sm text-muted">{REQUEST_STATUS_INFO[r.status].message}</p>
            {data.selected_teacher && (
              <p className="mb-4 rounded-xl bg-tint px-4 py-3 text-[15px]">Selected tutor: <Link href={`/admin/teachers/${data.selected_teacher.id}`} className="font-semibold hover:underline">{data.selected_teacher.display_name ?? "Tutor"}</Link>
                {data.selected_teacher.account_status === "suspended" && <span className="ml-2"><AccountPill status="suspended" /></span>}</p>
            )}
            <RequestActionsForm requestId={r.id} status={r.status} />
          </Panel>

          <Panel title="Private details" id="pd-h">
            <p className="mb-3 text-sm text-muted">For support only. Tutors see these only after both sides confirm. Do not copy or share them.</p>
            {pv ? (
              <dl className="space-y-2 text-[15px]">
                <div><dt className="font-semibold">Parent</dt><dd className="text-muted">{data.parent ? <Link href={`/admin/users/${data.parent.id}`} className="hover:underline">{pv.parent_name}</Link> : pv.parent_name}
                  {data.parent?.account_status === "suspended" && <span className="ml-2"><AccountPill status="suspended" /></span>}</dd></div>
                <div><dt className="font-semibold">Phone</dt><dd className="text-muted">{pv.contact_phone} · prefers {labelIn(CONTACT_METHODS, pv.contact_method).toLowerCase()}</dd></div>
                {data.parent?.email && <div><dt className="font-semibold">Account email</dt><dd className="break-all text-muted">{data.parent.email}</dd></div>}
                <div><dt className="font-semibold">Student</dt><dd className="text-muted">{pv.student_display_name}{pv.school_name ? `, ${pv.school_name}` : ""}</dd></div>
                <div><dt className="font-semibold">Address</dt><dd className="whitespace-pre-line text-muted">{pv.address || "—"}</dd></div>
              </dl>
            ) : <p className="text-muted">No private record.</p>}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
