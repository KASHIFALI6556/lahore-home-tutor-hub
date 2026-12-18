"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { FormAlert } from "@/components/forms/auth-fields";
import { buttonClass } from "@/components/ui/button";
import { initialFormState } from "@/lib/auth/types";
import { submitForReviewAction } from "@/lib/teacher/actions";

type Group = { n: number; label: string; problems: string[] };

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={disabled || pending} className={buttonClass("primary")}
      onClick={(e) => { if (!window.confirm("Submit your application for review? You will not be able to edit it while it is being reviewed.")) e.preventDefault(); }}>
      {pending ? "Submitting…" : "Submit for review"}
    </button>
  );
}

export function ReviewPanel({ groups, canSubmit }: { groups: Group[]; canSubmit: boolean }) {
  const [state, action] = useActionState(submitForReviewAction, initialFormState);
  const open = groups.filter((g) => g.problems.length > 0);
  return (
    <section aria-labelledby="submit-h" className="rounded-2xl border-2 border-brand bg-white p-6 shadow-card">
      <h2 id="submit-h" className="text-2xl">Submit for review</h2>
      {open.length > 0 ? (
        <>
          <p className="mt-2 text-muted">Finish these before you can submit:</p>
          <ul className="mt-3 space-y-3">
            {open.map((g) => (
              <li key={g.n}>
                <Link href={`/dashboard/teacher/onboarding?step=${g.n}`} className="font-semibold text-brand hover:underline">Step {g.n}: {g.label}</Link>
                <ul className="ml-5 list-disc text-muted">{g.problems.map((p) => <li key={p}>{p}</li>)}</ul>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-muted">Everything required is complete. When you submit, our team will review your profile and documents. You will see the decision on your dashboard.</p>
      )}
      <form action={action} className="mt-5 space-y-3">
        <FormAlert state={state} />
        <SubmitButton disabled={!canSubmit || open.length > 0} />
      </form>
    </section>
  );
}
