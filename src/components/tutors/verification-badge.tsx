import { BadgeCheck, FlaskConical } from "lucide-react";
import type { Tutor } from "@/lib/tutors";

/** Only a tutor with status "verified" (set after admin approval in a later phase) can show the Verified badge. */
export function VerificationBadge({ status }: { status: Tutor["status"] }) {
  if (status === "verified") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-bg px-3 py-1 text-sm font-semibold text-ok-fg">
        <BadgeCheck size={16} aria-hidden="true" /> Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-demo-bg px-3 py-1 text-sm font-semibold text-demo-fg">
      <FlaskConical size={16} aria-hidden="true" /> Demo profile
    </span>
  );
}
