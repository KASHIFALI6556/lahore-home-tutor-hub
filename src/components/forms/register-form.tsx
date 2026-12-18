"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormAlert, SubmitButton, TextField, inputClass } from "./auth-fields";
import { registerAction } from "@/lib/auth/actions";
import { initialFormState, type SignupRole } from "@/lib/auth/types";
import type { Option } from "@/lib/reference";

const roles: { id: SignupRole; title: string; text: string }[] = [
  { id: "parent", title: "I’m a parent", text: "Find a tutor for my child." },
  { id: "teacher", title: "I’m a tutor", text: "Offer lessons and get reviewed." },
];

export function RegisterForm({ defaultRole, areas }: { defaultRole: SignupRole; areas: Option[] }) {
  const [state, action] = useActionState(registerAction, initialFormState);
  const fe = state.fieldErrors ?? {};
  const chosen = state.values?.role === "teacher" || state.values?.role === "parent" ? state.values.role : defaultRole;

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-2xl border border-line bg-white p-6 shadow-card">
        <h2 className="text-2xl">Check your email</h2>
        <p className="mt-3 text-muted">{state.message}</p>
        <p className="mt-4 text-sm text-muted">Once your email is verified you can <Link href="/login" className="font-semibold text-brand hover:underline">log in</Link>.</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
      <FormAlert state={state} />

      <fieldset>
        <legend className="text-sm font-semibold">I am registering as</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {roles.map((r) => (
            <label key={r.id} className="flex cursor-pointer gap-3 rounded-xl border border-line p-4 has-[:checked]:border-brand has-[:checked]:bg-tint">
              <input type="radio" name="role" value={r.id} defaultChecked={chosen === r.id} required className="mt-1 h-4 w-4 accent-[var(--color-brand)]" />
              <span><span className="block font-semibold">{r.title}</span><span className="text-sm text-muted">{r.text}</span></span>
            </label>
          ))}
        </div>
        {fe.role && <p role="alert" className="mt-1 text-sm text-red-700">{fe.role}</p>}
      </fieldset>

      <TextField id="reg-name" name="fullName" label="Full name" autoComplete="name" defaultValue={state.values?.fullName} error={fe.fullName} />
      <TextField id="reg-email" name="email" label="Email" type="email" autoComplete="email" defaultValue={state.values?.email} error={fe.email} />
      <TextField id="reg-phone" name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" defaultValue={state.values?.phone}
        error={fe.phone} hint="Pakistani mobile, for example 0300 1234567. Kept private; never shown on public pages." />

      <Field id="reg-area" label="Area in Lahore (optional)" error={fe.area}>
        <select id="reg-area" name="area" defaultValue={state.values?.area ?? ""} className={inputClass} aria-invalid={fe.area ? true : undefined} aria-describedby={fe.area ? "reg-area-msg" : undefined}>
          <option value="">Choose later</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
      </Field>

      <TextField id="reg-password" name="password" label="Password" type="password" autoComplete="new-password" error={fe.password}
        hint="At least 8 characters with a letter and a number. For a strong password, 12 or more characters mixing uppercase and lowercase letters, numbers and a symbol is safest." />
      <TextField id="reg-confirm" name="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" error={fe.confirmPassword} />

      <div>
        <label className="flex gap-3 text-[15px]">
          <input type="checkbox" name="terms" required className="mt-1 h-4 w-4 accent-[var(--color-brand)]" aria-invalid={fe.terms ? true : undefined} />
          <span>I agree to the <Link href="/terms" target="_blank" className="font-semibold text-brand underline">Terms</Link> and <Link href="/privacy" target="_blank" className="font-semibold text-brand underline">Privacy policy</Link>.</span>
        </label>
        {fe.terms && <p role="alert" className="mt-1 text-sm text-red-700">{fe.terms}</p>}
      </div>

      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      <p className="text-sm text-muted">Already registered? <Link href="/login" className="font-semibold text-brand hover:underline">Log in</Link></p>
    </form>
  );
}
