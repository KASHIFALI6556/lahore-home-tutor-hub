import { ChevronDown } from "lucide-react";
import type { Faq } from "@/lib/faq";

/** Native <details>: keyboard accessible, no JavaScript needed. */
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-white">
      {items.map((f) => (
        <details key={f.q} className="group px-5 py-4">
          <summary className="flex list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {f.q}
            <ChevronDown aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-3 max-w-3xl text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
