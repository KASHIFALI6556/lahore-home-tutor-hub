"use client";

import Link from "next/link";
import { createContext, useActionState, useContext, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { initialFormState, type FormState } from "@/lib/auth/types";

const DirtyContext = createContext<{ dirty: boolean; setDirty: (v: boolean) => void }>({ dirty: false, setDirty: () => {} });
export const useDirty = () => useContext(DirtyContext);

/** Warns before leaving the page (tab close, refresh) while there are unsaved changes. */
export function OnboardingShell({ children }: { children: ReactNode }) {
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return <DirtyContext.Provider value={{ dirty, setDirty }}>{children}</DirtyContext.Provider>;
}

/** Wires a server action to a form and tracks "unsaved changes". */
export function useStepForm(action: (prev: FormState, fd: FormData) => Promise<FormState>) {
  const { setDirty } = useDirty();
  const [state, formAction] = useActionState(async (prev: FormState, fd: FormData): Promise<FormState> => {
    // When an action ends with redirect() ("Save and continue") there is no returned state; keep the old one.
    const next = (await action(prev, fd)) as FormState | undefined;
    if (next?.status === "success") setDirty(false);
    return next ?? prev;
  }, initialFormState);
  return { state, formAction, onChange: () => setDirty(true) };
}

type StepLink = { n: number; label: string; done: boolean };
export function StepNav({ current, steps }: { current: number; steps: StepLink[] }) {
  const { dirty, setDirty } = useDirty();
  const guard = (e: MouseEvent) => {
    if (!dirty) return;
    if (window.confirm("You have unsaved changes on this step. Leave without saving?")) setDirty(false);
    else e.preventDefault();
  };
  return (
    <nav aria-label="Onboarding steps">
      <ol className="grid gap-2 sm:grid-cols-5">
        {steps.map((s) => (
          <li key={s.n}>
            <Link
              href={`/dashboard/teacher/onboarding?step=${s.n}`}
              onClick={guard}
              aria-current={s.n === current ? "step" : undefined}
              className={`flex h-full items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold ${s.n === current ? "border-brand bg-tint text-ink" : "border-line bg-white text-muted hover:bg-tint"}`}
            >
              <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${s.done ? "bg-ok-fg text-white" : "bg-tint-strong text-ink-soft"}`}>{s.done ? "✓" : s.n}</span>
              <span>{s.label}{s.done && <span className="sr-only"> (complete)</span>}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
