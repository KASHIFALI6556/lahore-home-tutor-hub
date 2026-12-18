"use client";

import { useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";

type Variant = "primary" | "dark" | "outline";

/**
 * A button that asks for confirmation in an accessible dialog (native <dialog>: focus is
 * trapped and Escape closes it) before submitting the surrounding form with name=value.
 */
export function ConfirmSubmit({ label, title, body, confirmLabel, name, value, variant = "outline", danger = false }: {
  label: string; title: string; body: string; confirmLabel?: string; name: string; value: string; variant?: Variant; danger?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { pending } = useFormStatus();
  const id = useId();
  return (
    <>
      <button type="button" disabled={pending} className={buttonClass(variant)} onClick={() => ref.current?.showModal()}>
        {pending ? "Saving…" : label}
      </button>
      <dialog ref={ref} aria-labelledby={`${id}-t`} aria-describedby={`${id}-b`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-line p-0 shadow-panel backdrop:bg-ink/50">
        <div className="space-y-4 p-6">
          <h2 id={`${id}-t`} className="text-2xl">{title}</h2>
          <p id={`${id}-b`} className="text-muted">{body}</p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" autoFocus className={buttonClass("outline")} onClick={() => ref.current?.close()}>Go back</button>
            <button type="submit" name={name} value={value} className={buttonClass(danger ? "dark" : "primary")} onClick={() => ref.current?.close()}>
              {confirmLabel ?? label}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
