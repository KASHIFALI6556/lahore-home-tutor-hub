import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountStatusForm } from "@/components/admin/forms";
import { ReviewForm } from "@/components/admin/review-form";
import { AccountPill, AdminHeader, fmtDate, fmtDateTime } from "@/components/admin/ui";
import { RequestStatusPill, ResponsePill } from "@/components/requests/status-pill";
import { StatusPill } from "@/components/teacher/status-pill";
import { loadUser } from "@/lib/admin/data";
import { requireRole } from "@/lib/auth/session";
import { formatClasses, formatPKR } from "@/lib/format";
import { areaOptions, curriculumOptions, labelOf, modeOptions, subjectOptions } from "@/lib/reference";
import { publicAvatarUrl } from "@/lib/supabase/storage";
import { loadEvents, loadSnapshot, signedDocumentLinks } from "@/lib/teacher/data";
import { DAYS, DOC_TYPES, FEE_BASES, GENDERS, QUALIFICATION_LEVELS, STATUS_INFO, TIMES, formatBytes, isUuid, labelFor, submissionProblems } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Review application", robots: { index: false, follow: false } };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const list = (ids: string[], f: (id: string) => string) => (ids.length ? ids.map(f).join(", ") : "—");

export default async function AdminTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("admin");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const snap = await loadSnapshot(id);
  if (!snap) notFound();
  const [events, links, user] = await Promise.all([loadEvents(id), signedDocumentLinks(snap.documents), loadUser(id)]);
  const account = user.data?.profile;

  const t = snap.teacher;
  const avatar = publicAvatarUrl(t.avatar_path);
  const problems = submissionProblems(snap);
  const name = snap.person.full_name ?? t.display_name ?? "Teacher";

  return (
    <div className="space-y-8">
      <AdminHeader title={name} back={{ href: "/admin/teachers", label: "Back to tutors" }}
        actions={<>
          <Link href={`/admin/users/${id}`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold hover:bg-tint">Account details</Link>
          {t.verification_status === "approved" && account?.account_status !== "suspended" && <Link href={`/tutors/${t.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold hover:bg-tint">Public profile<span className="sr-only"> (opens in a new tab)</span></Link>}
        </>} />
      {account?.account_status === "suspended" && (
        <p role="note" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">This account is suspended{account.suspended_at ? ` since ${fmtDate(account.suspended_at)}` : ""}. It is hidden from public listings and matching. Reason: {account.suspension_reason ?? "—"}</p>
      )}

        <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-8">
            <section aria-labelledby="ov-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="ov-h" className="text-2xl">Application</h2>
                <StatusPill status={t.verification_status} />
              </div>
              <p className="mt-2 text-muted">{STATUS_INFO[t.verification_status].message}</p>
              <div className="mt-4 flex gap-4">
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} alt={`Profile photo of ${name}`} width={96} height={96} className="h-24 w-24 rounded-full border border-line object-cover" />
                ) : <div aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-full bg-tint-strong text-sm text-muted">No photo</div>}
                <dl className="space-y-1 text-[15px]">
                  <div><dt className="inline font-semibold">Public name: </dt><dd className="inline text-muted">{t.display_name ?? "—"}</dd></div>
                  <div><dt className="inline font-semibold">Email: </dt><dd className="inline break-all text-muted">{snap.person.email}</dd></div>
                  <div><dt className="inline font-semibold">Mobile: </dt><dd className="inline text-muted">{snap.person.phone ?? "—"}</dd></div>
                  <div><dt className="inline font-semibold">Area: </dt><dd className="inline text-muted">{t.area ? labelOf(areaOptions, t.area) : "—"}, {t.city}</dd></div>
                  <div><dt className="inline font-semibold">Gender: </dt><dd className="inline text-muted">{labelFor(GENDERS, t.gender) || "—"}</dd></div>
                </dl>
              </div>
              <h3 className="mt-5 font-semibold">Introduction</h3>
              <p className="mt-1 whitespace-pre-line text-muted">{t.bio ?? "—"}</p>
            </section>

            <section aria-labelledby="edu-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 id="edu-h" className="text-2xl">Education and experience</h2>
              <dl className="mt-4 space-y-3 text-[15px]">
                <div><dt className="font-semibold">Highest qualification</dt><dd className="text-muted">{labelFor(QUALIFICATION_LEVELS, t.highest_qualification) || "—"}</dd></div>
                <div><dt className="font-semibold">Qualifications</dt><dd className="text-muted">{snap.qualifications.length === 0 ? "—" : (
                  <ul className="list-disc pl-5">{snap.qualifications.map((q) => <li key={q.id}>{q.title}, {q.institution}{q.field_of_study ? ` (${q.field_of_study})` : ""}{q.graduation_year ? `, ${q.graduation_year}` : ""} · {labelFor(QUALIFICATION_LEVELS, q.level)}</li>)}</ul>
                )}</dd></div>
                <div><dt className="font-semibold">Experience</dt><dd className="text-muted">{t.experience_years === null ? "—" : `${t.experience_years} years`}</dd></div>
                <div><dt className="font-semibold">Subjects</dt><dd className="text-muted">{list(t.subjects, (s) => labelOf(subjectOptions, s))}</dd></div>
                <div><dt className="font-semibold">Classes</dt><dd className="text-muted">{t.classes.length ? formatClasses(t.classes) : "—"}</dd></div>
                <div><dt className="font-semibold">Curriculum or board</dt><dd className="text-muted">{list(t.curricula, (c) => labelOf(curriculumOptions, c))}</dd></div>
                <div><dt className="font-semibold">Teaching approach</dt><dd className="whitespace-pre-line text-muted">{t.teaching_approach ?? "—"}</dd></div>
                <div><dt className="font-semibold">Previous experience</dt><dd className="whitespace-pre-line text-muted">{t.experience_description ?? "—"}</dd></div>
              </dl>
            </section>

            <section aria-labelledby="pref-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 id="pref-h" className="text-2xl">Tuition preferences</h2>
              <dl className="mt-4 space-y-3 text-[15px]">
                <div><dt className="font-semibold">Mode</dt><dd className="text-muted">{list(t.modes, (m) => labelOf(modeOptions, m))}</dd></div>
                <div><dt className="font-semibold">Home tuition areas</dt><dd className="text-muted">{list(t.teaching_areas, (a) => labelOf(areaOptions, a))}{t.max_travel_km ? ` · up to ${t.max_travel_km} km` : ""}</dd></div>
                <div><dt className="font-semibold">Availability</dt><dd className="text-muted">{list(t.available_days, (d) => labelFor(DAYS, d))} · {list(t.available_times, (x) => labelFor(TIMES, x))}</dd></div>
                <div><dt className="font-semibold">Expected fee</dt><dd className="text-muted">{t.fee_amount !== null && t.fee_basis ? `${formatPKR(t.fee_amount)} ${labelFor(FEE_BASES, t.fee_basis)} · ${t.show_fee ? "will be shown publicly" : "hidden from public"}` : "—"}</dd></div>
              </dl>
            </section>

            <section aria-labelledby="docs-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 id="docs-h" className="text-2xl">Verification documents</h2>
              <p className="mt-1 text-sm text-muted">Private files. Links open in a new tab and expire after 5 minutes; reload this page for a fresh link. Do not share or save them outside the review.</p>
              <div className="mt-4 space-y-5">
                {DOC_TYPES.map((d) => {
                  const have = snap.documents.filter((x) => x.doc_type === d.id);
                  return (
                    <div key={d.id}>
                      <h3 className="font-semibold">{d.label} <span className="font-normal text-muted">({d.required ? "required" : "optional"})</span></h3>
                      {have.length === 0 ? <p className={d.required ? "text-demo-fg" : "text-muted"}>{d.required ? "Missing" : "None"}</p> : (
                        <ul className="mt-1 space-y-1">
                          {have.map((f) => (
                            <li key={f.id} className="flex flex-wrap items-center gap-x-3 text-[15px]">
                              <span className="break-all">{f.original_name}</span><span className="text-sm text-muted">{formatBytes(f.size_bytes)}</span>
                              {links[f.id] ? <a href={links[f.id]} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">Open<span className="sr-only"> {f.original_name}</span></a> : <span className="text-sm text-red-700">Link unavailable</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <aside className="space-y-8">
            <section aria-labelledby="dec-h" className="rounded-2xl border-2 border-brand bg-white p-6 shadow-card">
              <h2 id="dec-h" className="text-2xl">Decision</h2>
              {problems.length > 0 && <p role="note" className="mt-3 rounded-xl bg-demo-bg px-4 py-3 text-sm text-demo-fg">Incomplete: {problems.join(" ")}</p>}
              <div className="mt-4"><ReviewForm teacherId={id} status={t.verification_status} /></div>
            </section>
            <section aria-labelledby="acct-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="acct-h" className="text-2xl">Account</h2>
                {account && <AccountPill status={account.account_status} />}
              </div>
              {account ? (
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-muted">Joined {fmtDate(account.created_at)} · Last sign-in {fmtDateTime(account.last_sign_in_at)}</p>
                  <AccountStatusForm userId={id} role={account.role} status={account.account_status} name={name} isSelf={id === me.id} />
                </div>
              ) : <p className="mt-3 text-muted">Account controls need the Phase 5 database update (supabase/SETUP-PHASE5.md).</p>}
            </section>
            <section aria-labelledby="hist-h" className="rounded-2xl bg-tint p-6">
              <h2 id="hist-h" className="text-xl">History</h2>
              {events.length === 0 ? <p className="mt-2 text-muted">No decisions yet.</p> : (
                <ol className="mt-3 space-y-4">
                  {events.map((e) => (
                    <li key={e.id} className="text-[15px]"><p className="font-semibold">{STATUS_INFO[e.to_status].label}</p><p className="text-sm text-muted">{when(e.created_at)}</p>{e.note && <p className="mt-1 text-muted">{e.note}</p>}</li>
                  ))}
                </ol>
              )}
            </section>
            <section aria-labelledby="resp-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 id="resp-h" className="text-xl">Tuition requests</h2>
              {!user.data || user.data.responses.length === 0 ? <p className="mt-2 text-muted">This tutor has not responded to or been invited to any request.</p> : (
                <ul className="mt-3 divide-y divide-line">
                  {user.data.responses.map((r) => (
                    <li key={r.request_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <Link href={`/admin/requests/${r.request_id}`} className="font-semibold hover:underline">{r.reference}</Link>
                      <span className="flex flex-wrap gap-2"><ResponsePill status={r.status} /><RequestStatusPill status={r.request_status} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
    </div>
  );
}
