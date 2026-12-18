import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, Home, Laptop, Lock, MapPin } from "lucide-react";
import { VerificationBadge } from "@/components/tutors/verification-badge";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { formatClasses, formatPKR } from "@/lib/format";
import { areaOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import { FEE_BASES, QUALIFICATION_LEVELS, labelFor } from "@/lib/teacher/rules";
import { demoTutors, getTutorBySlug } from "@/lib/tutors";

// Re-check the database every 5 minutes. Slugs not pre-built here are rendered on demand.
export const revalidate = 300;
export const generateStaticParams = () => demoTutors.map((t) => ({ slug: t.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = await getTutorBySlug((await params).slug);
  if (!t) return {};
  return { title: `${t.displayName}${t.status === "demo" ? " (demo profile)" : ""}`, robots: t.status === "demo" ? { index: false, follow: true } : undefined };
}

export default async function TutorPage({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getTutorBySlug((await params).slug);
  if (!t) notFound();
  const demo = t.status === "demo";
  return (
    <Container className="py-10">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <Link href="/find-a-tutor" className="hover:underline">Find a tutor</Link> <span aria-hidden="true">/</span> <span aria-current="page">{t.displayName}</span>
      </nav>
      {demo && (
        <p role="note" className="mb-6 rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">
          <strong>Demo profile.</strong> This page shows how a real tutor profile will look. This is not a real teacher and has not been verified.
        </p>
      )}
      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-8">
          <header className="flex items-start gap-4">
            {t.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.avatarUrl} alt={`Profile photo of ${t.displayName}`} width={64} height={64} className="h-16 w-16 rounded-full border border-line object-cover" />
            ) : (
              <div aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-tint-strong font-serif text-3xl font-semibold text-ink-soft">{t.displayName.slice(-1)}</div>
            )}
            <div>
              <h1 className="text-4xl">{t.displayName}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-3"><VerificationBadge status={t.status} />
                <span className="flex items-center gap-1.5 text-muted"><MapPin size={16} aria-hidden="true" />{labelOf(areaOptions, t.area)} area</span></div>
            </div>
          </header>
          <section aria-labelledby="about"><h2 id="about" className="text-2xl">About</h2><p className="mt-2 max-w-2xl text-muted">{t.bio}</p></section>
          {t.qualifications && t.qualifications.length > 0 && (
            <section aria-labelledby="quals"><h2 id="quals" className="text-2xl">Qualifications</h2>
              <ul className="mt-2 space-y-2 text-muted">
                {t.qualifications.map((q, i) => (
                  <li key={`${q.title}-${i}`}><span className="font-semibold text-ink">{q.title}</span>, {q.institution}{q.field ? ` (${q.field})` : ""}{q.year ? `, ${q.year}` : ""}<span className="sr-only"> · {labelFor(QUALIFICATION_LEVELS, q.level)}</span></li>
                ))}
              </ul>
            </section>
          )}
          {(t.teachingApproach || t.experienceDescription) && (
            <section aria-labelledby="approach"><h2 id="approach" className="text-2xl">Teaching approach and experience</h2>
              {t.teachingApproach && <p className="mt-2 max-w-2xl whitespace-pre-line text-muted">{t.teachingApproach}</p>}
              {t.experienceDescription && <p className="mt-3 max-w-2xl whitespace-pre-line text-muted">{t.experienceDescription}</p>}
            </section>
          )}
          <section aria-labelledby="teaches">
            <h2 id="teaches" className="text-2xl">Teaches</h2>
            <dl className="mt-3 space-y-4">
              <div><dt className="font-semibold">Subjects</dt><dd className="mt-1 flex flex-wrap gap-2">{t.subjects.map((s) => <Chip key={s}>{labelOf(subjectOptions, s)}</Chip>)}</dd></div>
              <div><dt className="font-semibold">Classes</dt><dd className="text-muted">{formatClasses(t.classes)}</dd></div>
              <div><dt className="font-semibold">Curriculum</dt><dd className="mt-1 flex flex-wrap gap-2">{t.curricula.map((c) => <Chip key={c}>{labelOf(curriculumOptions, c)}</Chip>)}</dd></div>
              <div><dt className="font-semibold">Experience</dt><dd className="flex items-center gap-1.5 text-muted"><Clock size={16} aria-hidden="true" /> {t.experienceYears} years{demo && " (sample figure)"}</dd></div>
              {t.fee && <div><dt className="font-semibold">Expected fee</dt><dd className="text-muted">{formatPKR(t.fee.amount)} {labelFor(FEE_BASES, t.fee.basis)}</dd></div>}
              {t.teachingAreas && t.teachingAreas.length > 0 && <div><dt className="font-semibold">Home tuition areas</dt><dd className="mt-1 flex flex-wrap gap-2">{t.teachingAreas.map((a) => <Chip key={a}>{labelOf(areaOptions, a)}</Chip>)}</dd></div>}
              <div><dt className="font-semibold">Lesson type</dt><dd className="flex flex-wrap gap-4 text-muted">
                {t.modes.includes("home") && <span className="flex items-center gap-1.5"><Home size={16} aria-hidden="true" /> Home tuition</span>}
                {t.modes.includes("online") && <span className="flex items-center gap-1.5"><Laptop size={16} aria-hidden="true" /> Online</span>}</dd></div>
            </dl>
          </section>
        </div>
        <aside className="space-y-5">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <h2 className="text-xl">Request this tutor</h2>
            <p className="mt-2 text-muted">{demo && "Demo profiles can’t be requested. "}To get this tutor, create a tuition request. Matching tutors can respond, and you choose.</p>
            <div className="mt-4 flex flex-col gap-2">
              {!demo && <ButtonLink href="/dashboard/parent/requests/new">Create a tuition request</ButtonLink>}
              <ButtonLink href="/find-a-tutor" variant={demo ? "primary" : "outline"}>Browse other tutors</ButtonLink>
              <ButtonLink href="/contact" variant="outline">Contact us</ButtonLink>
            </div>
          </div>
          <div className="rounded-2xl bg-tint p-5">
            <h2 className="flex items-center gap-2 text-xl"><Lock size={18} aria-hidden="true" /> Kept private</h2>
            <p className="mt-2 text-sm text-muted">We never show a tutor’s CNIC, documents, phone number or home address on a public profile.</p>
          </div>
        </aside>
      </div>
    </Container>
  );
}
