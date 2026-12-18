"use client";

import { buttonClass } from "@/components/ui/button";

/** Shown if an admin page crashes. No error details are shown (they can contain data). */
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl space-y-4 rounded-2xl border border-line bg-white p-6 shadow-card">
      <h1 className="text-2xl">Something went wrong</h1>
      <p className="text-muted">This admin page could not be shown. Try again. If it keeps happening, check that every SQL file in <code>supabase/migrations</code> has been run.</p>
      <button type="button" onClick={reset} className={buttonClass("primary")}>Try again</button>
    </div>
  );
}
