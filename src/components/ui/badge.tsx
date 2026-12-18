import type { ReactNode } from "react";

export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full bg-tint px-3 py-1 text-sm font-medium text-ink-soft ${className}`}>{children}</span>;
}
