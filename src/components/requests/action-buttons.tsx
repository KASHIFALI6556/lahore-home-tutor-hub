"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/button";
import { parentActionAction, teacherResponseAction } from "@/lib/requests/actions";
import { teacherActions, type RequestStatus, type ResponseStatus } from "@/lib/requests/rules";

type Variant = "primary" | "outline" | "dark";
const small = "!min-h-10 !py-2";

/** A parent action on a request (invite, select, unselect, cancel, complete). The database re-checks everything. */
export function ParentActionButton({ requestId, action, slug, label, confirmText, variant = "outline" }: {
  requestId: string; action: "invite" | "select" | "unselect" | "cancel" | "complete"; slug?: string; label: string; confirmText?: string; variant?: Variant;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" disabled={pending} className={buttonClass(variant, small)}
        onClick={() => {
          if (confirmText && !window.confirm(confirmText)) return;
          setError("");
          start(async () => { const r = await parentActionAction(requestId, action, slug); if (!r.ok) setError(r.error); });
        }}>
        {pending ? "Please wait…" : label}
      </button>
      {error && <span role="alert" className="mt-1 max-w-xs text-sm text-red-700">{error}</span>}
    </span>
  );
}

/** What a tutor can do with one request, worked out from the same rules the database enforces. */
export function OpportunityActions({ requestId, myStatus, requestStatus }: { requestId: string; myStatus: ResponseStatus | null; requestStatus: RequestStatus }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actions = teacherActions(myStatus, requestStatus);

  const run = (action: "interested" | "withdraw" | "decline" | "confirm", confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setError("");
    start(async () => {
      const r = await teacherResponseAction(requestId, action, action === "interested" ? message : undefined);
      if (!r.ok) setError(r.error);
      else setMessage("");
    });
  };
  if (actions.length === 0) return null;

  return (
    <div className="space-y-3">
      {actions.includes("interested") && (
        <div>
          <label htmlFor={`msg-${requestId}`} className="block text-sm font-semibold">Short note to the parent (optional)</label>
          <textarea id={`msg-${requestId}`} rows={2} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)}
            aria-describedby={`msg-${requestId}-hint`} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink" />
          <p id={`msg-${requestId}-hint`} className="mt-1 text-sm text-muted">Do not include phone numbers, emails or links. Contact details are shared only after both sides confirm.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {actions.includes("interested") && <button type="button" disabled={pending} className={buttonClass("primary", small)} onClick={() => run("interested")}>{pending ? "Please wait…" : myStatus === "invited" ? "Accept invitation" : "I’m interested"}</button>}
        {actions.includes("confirm") && <button type="button" disabled={pending} className={buttonClass("primary", small)}
          onClick={() => run("confirm", "Confirm this tuition? Your name and mobile number will be shared with the parent, and the parent’s contact details with you.")}>{pending ? "Please wait…" : "Confirm tuition"}</button>}
        {actions.includes("decline") && <button type="button" disabled={pending} className={buttonClass("outline", small)} onClick={() => run("decline", "Decline this invitation?")}>Decline</button>}
        {actions.includes("withdraw") && <button type="button" disabled={pending} className={buttonClass("outline", small)} onClick={() => run("withdraw", "Withdraw from this request?")}>Withdraw</button>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
