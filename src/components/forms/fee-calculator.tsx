"use client";

import { useState } from "react";
import { calculateFirstMonth } from "@/lib/fees";
import { formatPKR } from "@/lib/format";
import { site } from "@/lib/site";

const presets = [10000, 15000, 20000, 30000];

export function FeeCalculator() {
  const [value, setValue] = useState("20000");
  const n = Number(value.replace(/,/g, ""));
  const split = value.trim() === "" ? null : calculateFirstMonth(n, site.firstMonthFeePercent);

  return (
    <div className="rounded-2xl border border-line bg-white p-6 shadow-card">
      <label htmlFor="fee" className="block text-sm font-semibold">Agreed monthly tuition fee (PKR)</label>
      <input id="fee" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d,]/g, ""))}
        aria-describedby="fee-result" className="mt-1.5 h-12 w-full rounded-xl border border-line px-3 text-lg" />
      <div className="mt-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button key={p} type="button" onClick={() => setValue(String(p))}
            className="min-h-10 rounded-full border border-line px-4 text-sm font-medium hover:border-brand hover:text-brand">{formatPKR(p)}</button>
        ))}
      </div>
      <div id="fee-result" aria-live="polite" className="mt-5">
        {split ? (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-tint p-4"><dt className="text-sm text-muted">Placement fee (month 1)</dt><dd className="mt-1 font-serif text-2xl font-semibold">{formatPKR(split.commission)}</dd></div>
            <div className="rounded-xl bg-tint p-4"><dt className="text-sm text-muted">You receive in month 1</dt><dd className="mt-1 font-serif text-2xl font-semibold">{formatPKR(split.teacherFirstMonth)}</dd></div>
            <div className="rounded-xl bg-tint p-4"><dt className="text-sm text-muted">You receive from month 2</dt><dd className="mt-1 font-serif text-2xl font-semibold">{formatPKR(split.teacherFromMonthTwo)}</dd></div>
          </dl>
        ) : (
          <p className="text-sm text-demo-fg">Enter a monthly fee greater than zero.</p>
        )}
      </div>
      <p className="mt-4 text-sm text-muted">Based on a placement fee of {site.firstMonthFeePercent}% of the first month’s fee. Payment terms are confirmed when a placement is agreed. This is an estimate, not an invoice.</p>
    </div>
  );
}
