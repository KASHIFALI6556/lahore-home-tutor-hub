"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert, SubmitButton, TextField } from "./auth-fields";
import { loginAction } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/types";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(loginAction, initialFormState);
  return (
    <form action={action} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
      <FormAlert state={state} />
      <input type="hidden" name="next" value={next} />
      <TextField id="login-email" name="email" label="Email" type="email" autoComplete="email" defaultValue={state.values?.email} error={state.fieldErrors?.email} />
      <TextField id="login-password" name="password" label="Password" type="password" autoComplete="current-password" error={state.fieldErrors?.password} />
      <SubmitButton pendingLabel="Logging in…">Log in</SubmitButton>
      <p className="text-sm text-muted">
        <Link href="/forgot-password" className="font-semibold text-brand hover:underline">Forgot your password?</Link>
        {" · "}
        <Link href="/register" className="font-semibold text-brand hover:underline">Create an account</Link>
      </p>
    </form>
  );
}
