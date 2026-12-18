"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton, TextField } from "./auth-fields";
import { resetPasswordAction } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/types";

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPasswordAction, initialFormState);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
      <FormAlert state={state} />
      <TextField id="rp-password" name="password" label="New password" type="password" autoComplete="new-password" error={fe.password} hint="At least 8 characters with a letter and a number. For a strong password, 12 or more characters mixing uppercase and lowercase letters, numbers and a symbol is safest." />
      <TextField id="rp-confirm" name="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password" error={fe.confirmPassword} />
      <SubmitButton pendingLabel="Saving…">Set new password</SubmitButton>
    </form>
  );
}
