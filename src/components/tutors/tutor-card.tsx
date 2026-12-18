import Link from "next/link";
import { Clock, Laptop, Home, MapPin } from "lucide-react";
import { VerificationBadge } from "./verification-badge";
import { formatClasses, formatPKR } from "@/lib/format";
import { areaOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import { FEE_BASES, labelFor } from "@/lib/teacher/rules";
import type { Tutor } from "@/lib/tutors";

export function TutorCard({ tutor }: { tutor: Tutor }) {
  const subjects = tutor.subjects.map((s) => labelOf(subjectOptions, s));
  const shown = subjects.slice(0, 3);
  const more = subjects.length - shown.length;
  const demo = tutor.status === "demo";

  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex items-start gap-3">
        {tutor.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tutor.avatarUrl} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-full border border-line object-cover" />
        ) : (
          <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tint-strong font-serif text-xl font-semibold text-ink-soft">
            {tutor.displayName.trim().slice(-1)}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-xl">{tutor.displayName}</h3>
          <div className="mt-1.5"><VerificationBadge status={tutor.status} /></div>
        </div>
      </div>

      <dl className="mt-5 space-y-2.5 text-[15px]">
        <div><dt className="font-semibold">Subjects</dt><dd className="text-muted">{shown.join(", ")}{more > 0 && ` and ${more} more`}</dd></div>
        <div><dt className="font-semibold">Classes</dt><dd className="text-muted">{formatClasses(tutor.classes)}</dd></div>
        <div><dt className="font-semibold">Curriculum</dt><dd className="text-muted">{tutor.curricula.map((c) => labelOf(curriculumOptions, c)).join(", ")}</dd></div>
      </dl>

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
        <li className="flex items-center gap-1.5"><Clock size={16} aria-hidden="true" /> {tutor.experienceYears} years teaching{demo && " (sample)"}</li>
        <li className="flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" /> {labelOf(areaOptions, tutor.area)} area</li>
        {tutor.modes.includes("home") && <li className="flex items-center gap-1.5"><Home size={16} aria-hidden="true" /> Home tuition</li>}
        {tutor.modes.includes("online") && <li className="flex items-center gap-1.5"><Laptop size={16} aria-hidden="true" /> Online</li>}
        {tutor.fee && <li className="flex items-center gap-1.5 font-semibold text-ink">{formatPKR(tutor.fee.amount)} {labelFor(FEE_BASES, tutor.fee.basis)}</li>}
      </ul>

      {demo && <p className="mt-4 rounded-lg bg-demo-bg px-3 py-2 text-sm text-demo-fg">Sample layout only. Not a real teacher and not verified.</p>}

      <Link href={`/tutors/${tutor.slug}`} className="mt-auto pt-5 font-semibold text-brand underline-offset-4 hover:underline">
        View {demo ? "demo " : ""}profile<span className="sr-only"> of {tutor.displayName}</span>
      </Link>
    </article>
  );
}

export function TutorGrid({ tutors }: { tutors: Tutor[] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {tutors.map((t) => <li key={t.slug}><TutorCard tutor={t} /></li>)}
    </ul>
  );
}
