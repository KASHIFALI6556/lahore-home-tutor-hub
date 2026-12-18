import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { SignOutForm } from "@/components/layout/sign-out-form";
import { StatusPill } from "@/components/teacher/status-pill";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { formatClasses, formatPKR } from "@/lib/format";
import { areaOptions, curriculumOptions, labelOf, modeOptions, subjectOptions } from "@/lib/reference";
import { countUnread, getOpportunities } from "@/lib/requests/data";
import { isOpenStatus, teacherActions } from "@/lib/requests/rules";
import { loadEvents, loadSnapshot } from "@/lib/teacher/data";
import {
  DAYS, DOC_TYPES, FEE_BASES, QUALIFICATION_LEVELS, STATUS_INFO, TIMES, completionPercent, firstIncompleteStep, isEditableStatus,
  labelFor, stepProgress, submissionProblems,
} from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Tutor dashboard", robots: { index: false, follow: false } };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const list = (ids: string[], f: (id: string) => string) => (ids.length ? ids.map(f).join(", ") : "Not set");

export default async function TeacherDashboard() {
  const profile = await requireRole("teacher");
  const [snap, events] = await Promise.all([loadSnapshot(profile.id), loadEvents(profile.id)]);

  if (!snap) {
    return (
      <>
        <PageHero title="Account setup incomplete" crumb="Tutor dashboard" />
        <Container className="max-w-xl space-y-5 py-12">
          <p role="alert" className="rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">Your tutor profile could not be found. If you are the site owner, make sure every SQL file in <code>supabase/migrations</code> was run. Otherwise, please contact us.</p>
          <SignOutForm />
        </Container>
      </>
    );
  }

  const t = snap.teacher;
  const status = t.verification_status;
  const info = STATUS_INFO[status];
  const percent = completionPercent(snap);
  const steps = stepProgress(snap);
  const editable = isEditableStatus(status);
  const problems = submissionProblems(snap);
  const opportunities = status === "approved" ? await getOpportunities() : [];
  const awaiting = opportunities.filter((o) => isOpenStatus(o.status) && teacherActions(o.my_status, o.status).includes("interested")).length;
  const toConfirm = opportunities.filter((o) => teacherActions(o.my_status, o.status).includes("confirm")).length;
  const unread = await countUnread();
  const feedback = status === "rejected" || status === "resubmission_required" ? t.rejection_reason : null;

  return (
    <>
      <PageHero title={`Welcome, ${profile.full_name ?? "tutor"}`} crumb="Tutor dashboard" />
      <Container className="grid gap-8 py-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          <section aria-labelledby="status-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="status-h" className="text-2xl">Verification status</h2>
              <StatusPill status={status} />
            </div>
            <p className="mt-3 text-muted">{info.message}</p>
            {feedback && (
              <div role="note" className="mt-4 rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">
                <p className="font-semibold">Feedback from our team</p>
                <p className="mt-1">{feedback}</p>
              </div>
            )}
            {t.submitted_at && <p className="mt-3 text-sm text-muted">Submitted {when(t.submitted_at)}{t.reviewed_at ? ` · Last decision ${when(t.reviewed_at)}` : ""}</p>}
            <div className="mt-5 flex flex-wrap gap-3">
              {editable && <ButtonLink href={`/dashboard/teacher/onboarding?step=${firstIncompleteStep(snap)}`}>{status === "draft" ? "Continue onboarding" : "Update and resubmit"}</ButtonLink>}
              {status === "approved" && <ButtonLink href="/dashboard/teacher/onboarding?step=1" variant="outline">Edit profile</ButtonLink>}
              {status === "approved" && <ButtonLink href={`/tutors/${t.slug}`} variant="outline">View public profile</ButtonLink>}
              {!editable && status !== "approved" && <ButtonLink href="/dashboard/teacher/onboarding?step=1" variant="outline">View your application</ButtonLink>}
            </div>
            {status === "approved" && <p className="mt-3 text-sm text-muted">Editing public details sends your profile back for review and hides it from tutor listings until it is approved again.</p>}
          </section>

          {status === "approved" && (
            <section aria-labelledby="opp-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 id="opp-h" className="text-2xl">Tuition opportunities</h2>
              <p className="mt-2 text-muted">
                {awaiting + toConfirm === 0 ? "No requests need your response right now." : `${awaiting} open request${awaiting === 1 ? "" : "s"} match your profile${toConfirm ? `, and ${toConfirm} parent${toConfirm === 1 ? "" : "s"} selected you and wait${toConfirm === 1 ? "s" : ""} for your confirmation` : ""}.`}
              </p>
              <div className="mt-4"><ButtonLink href="/dashboard/teacher/opportunities">View opportunities</ButtonLink></div>
            </section>
          )}

          <section aria-labelledby="progress-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 id="progress-h" className="text-2xl">Profile completion: {percent}%</h2>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Profile completion" className="mt-3 h-3 overflow-hidden rounded-full bg-tint-strong">
              <div className="h-full bg-brand" style={{ width: `${percent}%` }} />
            </div>
            <ol className="mt-5 space-y-3">
              {steps.map((s) => (
                <li key={s.n} className="flex items-start gap-3">
                  <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${s.done ? "bg-ok-fg text-white" : "bg-tint-strong text-ink-soft"}`}>{s.done ? "✓" : s.n}</span>
                  <div>
                    <Link href={`/dashboard/teacher/onboarding?step=${s.n}`} className="font-semibold text-brand hover:underline">{s.label}<span className="sr-only">{s.done ? " (complete)" : " (incomplete)"}</span></Link>
                    {s.problems.length > 0 && <ul className="mt-1 list-disc pl-5 text-sm text-muted">{s.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
                  </div>
                </li>
              ))}
            </ol>
            {editable && problems.length === 0 && <p className="mt-4 rounded-xl bg-ok-bg px-4 py-3 text-ok-fg">Everything required is complete. Open step 5 to submit for review.</p>}
          </section>

          <section aria-labelledby="summary-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 id="summary-h" className="text-2xl">Your details</h2>
            <dl className="mt-4 space-y-4 text-[15px]">
              <div><dt className="font-semibold">Qualifications</dt>
                <dd className="text-muted">{snap.qualifications.length === 0 ? "None added" : (
                  <ul className="list-disc pl-5">{snap.qualifications.map((q) => <li key={q.id}>{q.title}, {q.institution}{q.graduation_year ? ` (${q.graduation_year})` : ""} · {labelFor(QUALIFICATION_LEVELS, q.level)}</li>)}</ul>
                )}</dd></div>
              <div><dt className="font-semibold">Experience</dt><dd className="text-muted">{t.experience_years === null ? "Not set" : `${t.experience_years} years`}</dd></div>
              <div><dt className="font-semibold">Subjects</dt><dd className="text-muted">{list(t.subjects, (s) => labelOf(subjectOptions, s))}</dd></div>
              <div><dt className="font-semibold">Classes</dt><dd className="text-muted">{t.classes.length ? formatClasses(t.classes) : "Not set"}</dd></div>
              <div><dt className="font-semibold">Curriculum or board</dt><dd className="text-muted">{list(t.curricula, (c) => labelOf(curriculumOptions, c))}</dd></div>
              <div><dt className="font-semibold">Teaching mode</dt><dd className="text-muted">{list(t.modes, (m) => labelOf(modeOptions, m))}</dd></div>
              <div><dt className="font-semibold">Home tuition areas</dt><dd className="text-muted">{list(t.teaching_areas, (a) => labelOf(areaOptions, a))}</dd></div>
              <div><dt className="font-semibold">Availability</dt><dd className="text-muted">{t.available_days.length ? `${list(t.available_days, (d) => labelFor(DAYS, d))} · ${list(t.available_times, (x) => labelFor(TIMES, x))}` : "Not set"}</dd></div>
              <div><dt className="font-semibold">Expected fee</dt><dd className="text-muted">{t.fee_amount !== null && t.fee_basis ? `${formatPKR(t.fee_amount)} ${labelFor(FEE_BASES, t.fee_basis)} (${t.show_fee ? "shown publicly" : "not shown publicly"})` : "Not set"}</dd></div>
            </dl>
          </section>

          <section aria-labelledby="docs-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 id="docs-h" className="text-2xl">Submitted documents</h2>
            <ul className="mt-4 space-y-3 text-[15px]">
              {DOC_TYPES.map((d) => {
                const have = snap.documents.filter((x) => x.doc_type === d.id);
                return (
                  <li key={d.id} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{d.label}{!d.required && <span className="font-normal text-muted"> (optional)</span>}</span>
                    <span className={have.length ? "text-ok-fg" : d.required ? "text-demo-fg" : "text-muted"}>{have.length ? `${have.length} uploaded` : d.required ? "Missing" : "None"}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-sm text-muted">Documents stay private. Only our verification team can open them.</p>
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="hist-h" className="rounded-2xl bg-tint p-6">
            <h2 id="hist-h" className="text-xl">Review history</h2>
            {events.length === 0 ? <p className="mt-2 text-muted">Nothing yet.</p> : (
              <ol className="mt-3 space-y-4">
                {events.map((e) => (
                  <li key={e.id} className="text-[15px]">
                    <p className="font-semibold">{STATUS_INFO[e.to_status].label}</p>
                    <p className="text-sm text-muted">{when(e.created_at)}</p>
                    {e.note && <p className="mt-1 text-muted">{e.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
          <p><Link href="/dashboard/notifications" className="font-semibold text-brand hover:underline">Notifications{unread > 0 ? ` (${unread} new)` : ""}</Link></p>
          <section aria-labelledby="acct-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
            <h2 id="acct-h" className="text-xl">Your account</h2>
            <dl className="mt-3 space-y-2 text-[15px]">
              <div><dt className="font-semibold">Email</dt><dd className="break-all text-muted">{profile.email}</dd></div>
              <div><dt className="font-semibold">Mobile (private)</dt><dd className="text-muted">{profile.phone ?? "Not set"}</dd></div>
            </dl>
          </section>
          <SignOutForm />
        </aside>
      </Container>
    </>
  );
}
