"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/teacher/actions";

export function DeleteButton({ label, confirmText, run }: { label: string; confirmText: string; run: () => Promise<ActionResult> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" disabled={pending} aria-label={label}
        onClick={() => {
          if (!window.confirm(confirmText)) return;
          setError("");
          start(async () => { const r = await run(); if (!r.ok) setError(r.error); });
        }}
        className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60">
        {pending ? "Removing…" : "Remove"}
      </button>
      {error && <span role="alert" className="mt-1 max-w-xs text-right text-sm text-red-700">{error}</span>}
    </span>
  );
}
