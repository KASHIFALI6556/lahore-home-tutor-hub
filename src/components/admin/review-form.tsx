"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { FormAlert } from "@/components/forms/auth-fields";
import { buttonClass } from "@/components/ui/button";
import { initialFormState } from "@/lib/auth/types";
import { reviewTeacherAction } from "@/lib/teacher/admin-actions";
import type { VerificationStatus } from "@/lib/teacher/rules";

function Action({ value, label, variant, confirmText }: { value: string; label: string; variant: "primary" | "outline" | "dark"; confirmText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name="action" value={value} disabled={pending} className={buttonClass(variant)}
      onClick={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}>
      {label}
    </button>
  );
}

export function ReviewForm({ teacherId, status }: { teacherId: string; status: VerificationStatus }) {
  const [state, action] = useActionState(reviewTeacherAction, initialFormState);
  const canStart = status === "submitted";
  const canDecide = status === "submitted" || status === "under_review";
  const canRevise = canDecide || status === "approved";

  if (!canRevise) {
    return <p className="text-muted">Nothing to decide right now. This application is waiting for the teacher ({status.replace(/_/g, " ")}).</p>;
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="teacherId" value={teacherId} />
      <FormAlert state={state} />
      <div>
        <label htmlFor="review-note" className="block text-sm font-semibold">Note to the teacher</label>
        <textarea id="review-note" name="note" rows={4} maxLength={500}
          aria-describedby="review-note-hint" className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink" />
        <p id="review-note-hint" className="mt-1 text-sm text-muted">Required (at least 10 characters) to reject or request changes. The teacher can read it. Do not include other people’s private details.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {canStart && <Action value="start_review" label="Start review" variant="outline" />}
        {canDecide && <Action value="approve" label="Approve" variant="primary" confirmText="Approve this tutor? Their profile will appear in public listings." />}
        <Action value="request_resubmission" label="Request changes" variant="outline" confirmText="Send this application back to the teacher for changes?" />
        <Action value="reject" label="Reject" variant="dark" confirmText="Reject this application? The teacher will see your note." />
      </div>
    </form>
  );
}
