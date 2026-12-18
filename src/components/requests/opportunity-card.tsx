import { formatDate, formatPKR } from "@/lib/format";
import { areaOptions, classOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import {
  REQUEST_BASES, REQUEST_DAYS, REQUEST_MODES, REQUEST_STATUS_INFO, REQUEST_TIMES, labelIn, scoreMatch, type ConfirmedContact, type Opportunity,
} from "@/lib/requests/rules";
import { OpportunityActions } from "./action-buttons";
import { RequestStatusPill, ResponsePill } from "./status-pill";

/**
 * A request as a tutor sees it: general facts only. There is no student name, school, address,
 * phone or email here, because the database function never returns them.
 */
export function OpportunityCard({ o, contact }: { o: Opportunity; contact?: ConfirmedContact | null }) {
  const m = scoreMatch(o.flags);
  const home = o.mode !== "online";
  return (
    <article className="rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl">{labelOf(classOptions, o.class)} · {o.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")}</h3>
        <div className="flex items-center gap-2">{o.my_status && <ResponsePill status={o.my_status} />}<RequestStatusPill status={o.status} /></div>
      </div>
      <p className="mt-1 text-sm text-muted">Request {o.reference} · posted {formatDate(o.created_at)}{o.initiated_by === "parent" && o.my_status === "invited" ? " · the parent invited you" : ""}</p>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-[15px] sm:grid-cols-2">
        <div><dt className="font-semibold">Curriculum</dt><dd className="text-muted">{labelOf(curriculumOptions, o.curriculum)}</dd></div>
        <div><dt className="font-semibold">Teaching mode</dt><dd className="text-muted">{labelIn(REQUEST_MODES, o.mode)}</dd></div>
        <div><dt className="font-semibold">Area</dt><dd className="text-muted">{home && o.areas.length ? o.areas.map((a) => labelOf(areaOptions, a)).join(", ") : "Online"}</dd></div>
        <div><dt className="font-semibold">Budget</dt><dd className="text-muted">{o.budget_min ? `${formatPKR(o.budget_min)} to ` : "Up to "}{formatPKR(o.budget_max)} {labelIn(REQUEST_BASES, o.budget_basis)}</dd></div>
        <div><dt className="font-semibold">Preferred days</dt><dd className="text-muted">{o.days.map((d) => labelIn(REQUEST_DAYS, d)).join(", ")}</dd></div>
        <div><dt className="font-semibold">Preferred times</dt><dd className="text-muted">{o.times.map((t) => labelIn(REQUEST_TIMES, t)).join(", ")}</dd></div>
        {o.goals && <div className="sm:col-span-2"><dt className="font-semibold">Goals</dt><dd className="whitespace-pre-line text-muted">{o.goals}</dd></div>}
        {o.extra && <div className="sm:col-span-2"><dt className="font-semibold">Other requirements</dt><dd className="whitespace-pre-line text-muted">{o.extra}</dd></div>}
      </dl>

      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand">Fit with your profile: {m.score} / 100</summary>
        <ul className="mt-2 space-y-1 text-[15px] text-muted">
          {m.reasons.map((r) => <li key={r}>✓ {r}</li>)}
          {m.cautions.map((c) => <li key={c} className="text-demo-fg">! {c}</li>)}
        </ul>
      </details>

      {contact?.view === "tutor" && (
        <div role="note" className="mt-4 rounded-xl bg-ok-bg px-4 py-3 text-ok-fg">
          <p className="font-semibold">Confirmed. Shared because you and the parent both confirmed.</p>
          <dl className="mt-2 space-y-1 text-[15px]">
            <div>Parent: <strong>{contact.parent_name}</strong></div>
            <div>Mobile: <strong>{contact.phone}</strong> (prefers {contact.contact_method})</div>
            <div>Student: <strong>{contact.student_name}</strong>{contact.school ? `, ${contact.school}` : ""}</div>
            {contact.address && <div>Address: <strong>{contact.address}</strong></div>}
          </dl>
          <p className="mt-2 text-sm">Please keep these details private and use them only to arrange this tuition.</p>
        </div>
      )}
      {!contact && o.status === "tutor_selected" && o.selected_me && <p className="mt-3 text-sm text-muted">The parent selected you. Confirm below if you can take this tuition.</p>}

      <div className="mt-4"><OpportunityActions requestId={o.id} myStatus={o.my_status} requestStatus={o.status} /></div>
      <p className="mt-3 text-xs text-muted">{REQUEST_STATUS_INFO[o.status].label}. Parent and student details stay private until you and the parent both confirm.</p>
    </article>
  );
}
