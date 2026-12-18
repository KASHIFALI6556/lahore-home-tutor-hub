import Link from "next/link";
import { TutorGrid } from "@/components/tutors/tutor-card";
import type { Tutor } from "@/lib/tutors";

export function Results({ tutors, resetHref }: { tutors: Tutor[]; resetHref: string }) {
  const allDemo = tutors.every((t) => t.status === "demo");
  if (tutors.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
        <h3 className="text-2xl">No tutors match these filters yet</h3>
        <p className="mx-auto mt-2 max-w-md text-muted">Try removing one filter, or choose a nearby area. Real tutors appear here after they have been reviewed and approved.</p>
        <Link href={resetHref} className="mt-4 inline-block font-semibold text-brand hover:underline">Clear filters</Link>
      </div>
    );
  }
  return (
    <>
      <p role="status" className="mb-4 text-muted">
        Showing <strong className="text-ink">{tutors.length}</strong> {allDemo ? "demo profile" : "tutor"}{tutors.length === 1 ? "" : "s"}.
        {allDemo && " These are samples that show the layout. Real verified tutors will appear here once teachers have been approved."}
      </p>
      <TutorGrid tutors={tutors} />
    </>
  );
}
