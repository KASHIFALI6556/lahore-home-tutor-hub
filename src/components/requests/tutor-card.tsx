import Link from "next/link";
import type { ReactNode } from "react";
import { formatPKR } from "@/lib/format";
import type { MatchResult, ResponseStatus } from "@/lib/requests/rules";
import { publicAvatarUrl } from "@/lib/supabase/storage";
import { FEE_BASES, QUALIFICATION_LEVELS, labelFor } from "@/lib/teacher/rules";
import { ResponsePill } from "./status-pill";

type Props = {
  slug: string; name: string | null; avatarPath: string | null; experienceYears: number | null; qualification: string | null;
  feeAmount: number | null; feeBasis: string | null; match: MatchResult; status?: ResponseStatus | null; message?: string | null; children?: ReactNode;
};

/** Public-safe tutor summary with a plain-language explanation of the match. No private data. */
export function TutorCard({ slug, name, avatarPath, experienceYears, qualification, feeAmount, feeBasis, match, status, message, children }: Props) {
  const avatar = publicAvatarUrl(avatarPath);
  const display = name ?? "Tutor";
  return (
    <article className="rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex items-start gap-4">
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 shrink-0 rounded-full border border-line object-cover" />
        ) : (
          <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-tint-strong font-serif text-2xl font-semibold text-ink-soft">{display.slice(-1)}</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl">{display}</h3>
            {status && <ResponsePill status={status} />}
          </div>
          <p className="text-sm text-muted">
            {qualification ? labelFor(QUALIFICATION_LEVELS, qualification) : "Qualification on profile"}
            {experienceYears !== null ? ` · ${experienceYears} yr experience` : ""}
            {feeAmount !== null && feeBasis ? ` · ${formatPKR(feeAmount)} ${labelFor(FEE_BASES, feeBasis)}` : ""}
          </p>
        </div>
        <p className="shrink-0 rounded-xl bg-tint px-3 py-1.5 text-center leading-tight"><span className="block font-serif text-2xl font-semibold">{match.score}</span><span className="text-xs text-muted">of 100</span></p>
      </div>
      {message && <p className="mt-3 rounded-xl bg-tint px-4 py-2.5 text-[15px]"><span className="font-semibold">Note from the tutor: </span>{message}</p>}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-brand">Why this tutor matches</summary>
        <ul className="mt-2 space-y-1 text-[15px] text-muted">
          {match.reasons.map((r) => <li key={r}>✓ {r}</li>)}
          {match.cautions.map((c) => <li key={c} className="text-demo-fg">! {c}</li>)}
        </ul>
      </details>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        <Link href={`/tutors/${slug}`} className="inline-flex min-h-10 items-center rounded-xl border-2 border-ink px-4 py-2 text-base font-semibold hover:bg-ink hover:text-white">View profile<span className="sr-only"> of {display}</span></Link>
        {children}
      </div>
    </article>
  );
}
