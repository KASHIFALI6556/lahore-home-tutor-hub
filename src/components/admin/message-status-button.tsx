"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/button";
import { setMessageStatusAction } from "@/lib/contact/admin-actions";

export function MessageStatusButton({ id, status, label }: { id: string; status: "new" | "read" | "closed"; label: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" disabled={pending} className={buttonClass("outline", "!min-h-9 !py-1.5 text-sm")}
        onClick={() => { setError(""); start(async () => { const r = await setMessageStatusAction(id, status); if (!r.ok) setError(r.error); }); }}>
        {pending ? "Saving…" : label}
      </button>
      {error && <span role="alert" className="mt-1 text-sm text-red-700">{error}</span>}
    </span>
  );
}
