"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Field, FormAlert, inputClass } from "@/components/forms/auth-fields";
import { buttonClass } from "@/components/ui/button";
import type { FormState } from "@/lib/auth/types";

type Opt = { id: string; label: string };

export function Visibility({ kind }: { kind: "public" | "private" }) {
  return (
    <span className={`ml-2 rounded-full px-2 py-0.5 align-middle text-xs font-semibold ${kind === "public" ? "bg-ok-bg text-ok-fg" : "bg-tint-strong text-ink-soft"}`}>
      {kind === "public" ? "Shown publicly" : "Private"}
    </span>
  );
}

/** What the form should show: what the person just typed (after an error), else what is saved. */
export const selectedFrom = (values: Record<string, string> | undefined, name: string, saved: string[]): string[] =>
  values && name in values ? values[name].split(",").filter(Boolean) : saved;
export const valueFrom = (values: Record<string, string> | undefined, name: string, saved: string | number | null | undefined): string =>
  values && name in values ? values[name] : saved === null || saved === undefined ? "" : String(saved);

type TFieldProps = {
  id: string; name: string; label: ReactNode; defaultValue?: string; error?: string; hint?: string;
  required?: boolean; readOnly?: boolean; numeric?: boolean; type?: "text" | "tel" | "email"; maxLength?: number; autoComplete?: string;
};
export function TField({ id, name, label, defaultValue, error, hint, required = true, readOnly, numeric, type = "text", maxLength, autoComplete }: TFieldProps) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} readOnly={readOnly} maxLength={maxLength} autoComplete={autoComplete}
        inputMode={numeric ? "numeric" : undefined} pattern={numeric ? "[0-9]*" : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={`${inputClass} ${readOnly ? "bg-tint text-muted" : ""}`} />
    </Field>
  );
}

export function TextAreaField({ id, name, label, defaultValue, error, hint, rows = 4, maxLength, required = false }: { id: string; name: string; label: ReactNode; defaultValue?: string; error?: string; hint?: string; rows?: number; maxLength?: number; required?: boolean }) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <textarea id={id} name={name} rows={rows} maxLength={maxLength} required={required} defaultValue={defaultValue}
        aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-msg` : undefined}
        className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink" />
    </Field>
  );
}

export function SelectField({ id, name, label, options, defaultValue, error, hint, placeholder, required = true }: { id: string; name: string; label: ReactNode; options: Opt[]; defaultValue?: string; error?: string; hint?: string; placeholder: string; required?: boolean }) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <select key={defaultValue ?? ""} id={id} name={name} defaultValue={defaultValue ?? ""} required={required}
        aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-msg` : undefined} className={inputClass}>
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function CheckGroup({ name, legend, options, selected, error, hint, columns = "sm:grid-cols-2 lg:grid-cols-3" }: { name: string; legend: ReactNode; options: Opt[]; selected: string[]; error?: string; hint?: string; columns?: string }) {
  return (
    <fieldset key={selected.join(",")} aria-describedby={error || hint ? `${name}-msg` : undefined}>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${columns}`}>
        {options.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-[15px] has-[:checked]:border-brand has-[:checked]:bg-tint">
            <input type="checkbox" name={name} value={o.id} defaultChecked={selected.includes(o.id)} className="h-4 w-4 accent-[var(--color-brand)]" />
            {o.label}
          </label>
        ))}
      </div>
      {error ? <p id={`${name}-msg`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>
        : hint ? <p id={`${name}-msg`} className="mt-1 text-sm text-muted">{hint}</p> : null}
    </fieldset>
  );
}

/** "Save draft" keeps you on the step; "Save and continue" moves to the next one. Both disable while saving. */
export function SaveBar({ state, last = false }: { state: FormState; last?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="space-y-3">
      <FormAlert state={state} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="save" disabled={pending} className={buttonClass("outline")}>{pending ? "Saving…" : "Save draft"}</button>
        {!last && <button type="submit" name="intent" value="next" disabled={pending} className={buttonClass("primary")}>{pending ? "Saving…" : "Save and continue"}</button>}
      </div>
    </div>
  );
}

export function LockedNotice({ children }: { children: ReactNode }) {
  return <p role="note" className="rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">{children}</p>;
}
