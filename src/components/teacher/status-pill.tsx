import { BadgeCheck } from "lucide-react";
import { STATUS_INFO, type StatusTone, type VerificationStatus } from "@/lib/teacher/rules";

const tone: Record<StatusTone, string> = {
  neutral: "bg-tint text-ink-soft",
  info: "bg-tint-strong text-ink",
  ok: "bg-ok-bg text-ok-fg",
  warn: "bg-demo-bg text-demo-fg",
  bad: "bg-red-50 text-red-800",
};

/** The check icon appears ONLY for "approved", which comes straight from the database. */
export function StatusPill({ status }: { status: VerificationStatus }) {
  const info = STATUS_INFO[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${tone[info.tone]}`}>
      {status === "approved" && <BadgeCheck size={16} aria-hidden="true" />}
      {info.label}
    </span>
  );
}
