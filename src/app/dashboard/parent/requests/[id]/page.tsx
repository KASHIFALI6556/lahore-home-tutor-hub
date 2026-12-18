import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/sections/page-hero";
import { ParentActionButton } from "@/components/requests/action-buttons";
import { RequestStatusPill } from "@/components/requests/status-pill";
import { TutorCard } from "@/components/requests/tutor-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { formatDate, formatPKR } from "@/lib/format";
import { areaOptions, classOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import { getConfirmedContact, getMatches, getMyRequest, getResponses } from "@/lib/requests/data";
import {
  CONTACT_METHODS, GENDER_PREFS, MATCH_WEIGHTS, REQUEST_BASES, REQUEST_DAYS, REQUEST_MODES, REQUEST_STATUS_INFO, REQUEST_TIMES,
  canParent, isOpenStatus, labelIn, rankMatches, scoreMatch,
} from "@/lib/requests/rules";
import { isUuid } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Tuition request", robots: { index: false, follow: false } };

export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("parent");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const found = await getMyRequest(id); // Row Level Security: only the parent's own request is returned
  if (!found) notFound();
  const { request: r, priv } = found;
  const created = (await searchParams).created;

  const open = isOpenStatus(r.status);
  const [matchesRaw, responsesRaw, contact] = await Promise.all([
    open ? getMatches(id) : Promise.resolve([]),
    getResponses(id),
    r.status === "confirmed" || r.status === "completed" ? getConfirmedContact(id) : Promise.resolve(null),
  ]);
  const matches = rankMatches(matchesRaw);
  const responses = responsesRaw.map((x) => ({ ...x, match: scoreMatch(x.flags) })).sort((a, b) => b.match.score - a.match.score);
  const home = r.preferred_mode !== "online";
  const info = REQUEST_STATUS_INFO[r.status];

  return (
    <>
      <PageHero title={`${labelOf(classOptions, r.class_or_grade)}: ${r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}`} crumb="Request" />
      <Container className="space-y-8 py-10">
        <p><Link href="/dashboard/parent" className="font-semibold text-brand hover:underline">← Back to dashboard</Link></p>
        {typeof created === "string" && <p role="status" className="rounded-xl bg-ok-bg px-4 py-3 text-ok-fg">Request submitted. Your reference number is <strong>{created}</strong>. Keep it if you contact us about this request.</p>}

        <section aria-labelledby="st-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="st-h" className="text-2xl">Status</h2><RequestStatusPill status={r.status} /></div>
          <p className="mt-2 text-muted">{info.message}</p>
          <p className="mt-1 text-sm text-muted">Reference {r.reference} · created {formatDate(r.created_at)}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {canParent(r.status, "unselect") && <ParentActionButton requestId={r.id} action="unselect" label="Choose a different tutor" confirmText="Remove your selection and look at other tutors?" />}
            {canParent(r.status, "complete") && <ParentActionButton requestId={r.id} action="complete" label="Mark as completed" variant="primary" confirmText="Mark this tuition as completed?" />}
            {canParent(r.status, "cancel") && <ParentActionButton requestId={r.id} action="cancel" label="Cancel request" variant="dark" confirmText="Cancel this request? Tutors will be told it is cancelled." />}
            <ButtonLink href={`/dashboard/parent/requests/new?from=${r.id}`} variant="outline" className="!min-h-10 !py-2">Start a new request from this one</ButtonLink>
          </div>
        </section>

        {contact?.view === "parent" && (
          <section aria-labelledby="ct-h" role="note" className="rounded-2xl bg-ok-bg p-6 text-ok-fg">
            <h2 id="ct-h" className="text-2xl">Your tutor’s contact</h2>
            <p className="mt-1">Shared because you and the tutor both confirmed.</p>
            <p className="mt-3 text-lg"><strong>{contact.tutor_name}</strong>{contact.tutor_phone ? ` · ${contact.tutor_phone}` : ""}</p>
          </section>
        )}

        {responses.length > 0 && (
          <section aria-labelledby="resp-h">
            <h2 id="resp-h" className="text-2xl">Tutor responses</h2>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {responses.map((x) => (
                <TutorCard key={x.slug} slug={x.slug} name={x.display_name} avatarPath={x.avatar_path} experienceYears={x.experience_years} qualification={x.highest_qualification}
                  feeAmount={x.fee_amount} feeBasis={x.fee_basis} match={x.match} status={x.status} message={x.message}>
                  {x.status === "interested" && canParent(r.status, "select") && (
                    <ParentActionButton requestId={r.id} action="select" slug={x.slug} label="Select this tutor" variant="primary"
                      confirmText="Select this tutor? Nothing is shared yet. If the tutor confirms, your name, phone number and address (if you gave one) are shared with them, and their phone number with you." />
                  )}
                </TutorCard>
              ))}
            </div>
          </section>
        )}

        {open && (
          <section aria-labelledby="match-h">
            <h2 id="match-h" className="text-2xl">Tutors that match your request</h2>
            <p className="mt-1 text-muted">Only approved tutors are shown. Invite a tutor to let them know about your request, or wait for tutors to respond.</p>
            {matches.length === 0 ? (
              <div className="mt-4 rounded-2xl bg-tint p-8 text-center">
                <p className="text-lg font-semibold">No approved tutor matches yet.</p>
                <p className="mt-1 text-muted">New tutors are approved over time and matching tutors can see your request. You can also adjust your requirements, for example a different area, mode or budget.</p>
                <ButtonLink href={`/dashboard/parent/requests/new?from=${r.id}`} className="mt-4">Adjust requirements</ButtonLink>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {matches.map((m) => (
                  <TutorCard key={m.slug} slug={m.slug} name={m.display_name} avatarPath={m.avatar_path} experienceYears={m.experience_years} qualification={m.highest_qualification}
                    feeAmount={m.fee_amount} feeBasis={m.fee_basis} match={m.match} status={m.response_status}>
                    {m.response_status === null && canParent(r.status, "invite") && <ParentActionButton requestId={r.id} action="invite" slug={m.slug} label="Invite to respond" confirmText="Invite this tutor? They will see your request (not your contact details)." />}
                  </TutorCard>
                ))}
              </div>
            )}
            <details className="mt-6 rounded-xl border border-line bg-white p-4">
              <summary className="cursor-pointer font-semibold">How matching works</summary>
              <p className="mt-2 text-[15px] text-muted">Matching uses fixed rules, not AI. A tutor appears only if they are approved, teach at least one of your subjects, your class and curriculum, and offer a mode you accept (and your tutor preference, if you set one). Each match then gets up to 100 points:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-muted">
                <li>Subjects covered: up to {MATCH_WEIGHTS.subjects}</li><li>Class: {MATCH_WEIGHTS.classLevel}</li><li>Curriculum or board: {MATCH_WEIGHTS.curriculum}</li><li>Teaching mode: {MATCH_WEIGHTS.mode}</li>
                <li>Area (home tuition): {MATCH_WEIGHTS.area}</li><li>Fee within your budget: {MATCH_WEIGHTS.budget} (half if the fee cannot be compared)</li><li>Preferred days: {MATCH_WEIGHTS.days}</li><li>Preferred times: {MATCH_WEIGHTS.times}</li>
              </ul>
            </details>
          </section>
        )}

        <section aria-labelledby="det-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
          <h2 id="det-h" className="text-2xl">Your request</h2>
          <dl className="mt-4 grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-2">
            <div><dt className="font-semibold">Class</dt><dd className="text-muted">{labelOf(classOptions, r.class_or_grade)}</dd></div>
            <div><dt className="font-semibold">Curriculum</dt><dd className="text-muted">{labelOf(curriculumOptions, r.curriculum)}</dd></div>
            <div className="sm:col-span-2"><dt className="font-semibold">Subjects</dt><dd className="text-muted">{r.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}</dd></div>
            <div><dt className="font-semibold">Teaching mode</dt><dd className="text-muted">{labelIn(REQUEST_MODES, r.preferred_mode)}</dd></div>
            <div><dt className="font-semibold">Areas</dt><dd className="text-muted">{home ? r.preferred_areas.map((a) => labelOf(areaOptions, a)).join(", ") : "Online"}</dd></div>
            <div><dt className="font-semibold">Days</dt><dd className="text-muted">{r.preferred_days.map((d) => labelIn(REQUEST_DAYS, d)).join(", ")}</dd></div>
            <div><dt className="font-semibold">Times</dt><dd className="text-muted">{r.preferred_time_slots.map((t) => labelIn(REQUEST_TIMES, t)).join(", ")}</dd></div>
            <div><dt className="font-semibold">Budget</dt><dd className="text-muted">{r.budget_min ? `${formatPKR(r.budget_min)} to ` : "Up to "}{formatPKR(r.budget_max)} {labelIn(REQUEST_BASES, r.budget_basis)}</dd></div>
            <div><dt className="font-semibold">Tutor preference</dt><dd className="text-muted">{labelIn(GENDER_PREFS, r.preferred_tutor_gender ?? "") || "No preference"}</dd></div>
            {r.learning_goals && <div className="sm:col-span-2"><dt className="font-semibold">Goals</dt><dd className="whitespace-pre-line text-muted">{r.learning_goals}</dd></div>}
            {r.additional_requirements && <div className="sm:col-span-2"><dt className="font-semibold">Other requirements</dt><dd className="whitespace-pre-line text-muted">{r.additional_requirements}</dd></div>}
          </dl>
          {priv && (
            <>
              <h3 className="mt-6 text-lg">Private details <span className="ml-1 rounded-full bg-tint-strong px-2 py-0.5 align-middle text-xs font-semibold text-ink-soft">Only you and admins can see these</span></h3>
              <dl className="mt-3 grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-2">
                <div><dt className="font-semibold">Student</dt><dd className="text-muted">{priv.student_display_name}</dd></div>
                <div><dt className="font-semibold">School</dt><dd className="text-muted">{priv.school_name ?? "—"}</dd></div>
                <div><dt className="font-semibold">Parent or guardian</dt><dd className="text-muted">{priv.parent_name}</dd></div>
                <div><dt className="font-semibold">Mobile</dt><dd className="text-muted">{priv.contact_phone} ({labelIn(CONTACT_METHODS, priv.contact_method)})</dd></div>
                {priv.address && <div className="sm:col-span-2"><dt className="font-semibold">Address</dt><dd className="text-muted">{priv.address}</dd></div>}
              </dl>
            </>
          )}
        </section>
      </Container>
    </>
  );
}
