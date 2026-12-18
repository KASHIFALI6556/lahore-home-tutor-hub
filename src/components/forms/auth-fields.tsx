"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";
import type { FormState } from "@/lib/auth/types";

export const inputClass = "mt-1.5 h-12 w-full rounded-xl border border-line bg-white px-3 text-base text-ink";

export function Field({ id, label, error, hint, children }: { id: string; label: ReactNode; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      {children}
      {error ? <p id={`${id}-msg`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>
        : hint ? <p id={`${id}-msg`} className="mt-1 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

type TextFieldProps = {
  id: string; name: string; label: string; type?: "text" | "email" | "password" | "tel";
  autoComplete?: string; defaultValue?: string; error?: string; hint?: string; inputMode?: "tel" | "email" | "text";
};

export function TextField({ id, name, label, type = "text", autoComplete, defaultValue, error, hint, inputMode }: TextFieldProps) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input id={id} name={name} type={type} autoComplete={autoComplete} defaultValue={defaultValue} inputMode={inputMode} required
        aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-msg` : undefined} className={inputClass} />
    </Field>
  );
}

export function FormAlert({ state }: { state: FormState }) {
  if (!state.message || state.status === "idle") return null;
  const ok = state.status === "success";
  return (
    <p role={ok ? "status" : "alert"} className={`rounded-xl px-4 py-3 text-[15px] ${ok ? "bg-ok-bg text-ok-fg" : "bg-red-50 text-red-800"}`}>
      {state.message}
    </p>
  );
}

export function SubmitButton({ children, pendingLabel = "Please wait…" }: { children: ReactNode; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={buttonClass("primary", "w-full")}>{pending ? pendingLabel : children}</button>;
}
