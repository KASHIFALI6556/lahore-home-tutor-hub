"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/button";
import { markNotificationsReadAction } from "@/lib/requests/actions";

export function MarkReadButton() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" disabled={pending} className={buttonClass("outline", "!min-h-10 !py-2")}
        onClick={() => { setError(""); start(async () => { const r = await markNotificationsReadAction(); if (!r.ok) setError(r.error); }); }}>
        {pending ? "Please wait…" : "Mark all as read"}
      </button>
      {error && <span role="alert" className="mt-1 text-sm text-red-700">{error}</span>}
    </span>
  );
}
