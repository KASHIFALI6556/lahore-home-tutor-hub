"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert, SubmitButton, TextField } from "./auth-fields";
import { forgotPasswordAction } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/types";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, initialFormState);
  return (
    <form action={action} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
      <FormAlert state={state} />
      <TextField id="fp-email" name="email" label="Email" type="email" autoComplete="email" defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
      <p className="text-sm text-muted"><Link href="/login" className="font-semibold text-brand hover:underline">Back to log in</Link></p>
    </form>
  );
}
