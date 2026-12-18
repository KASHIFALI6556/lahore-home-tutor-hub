import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { PageHero } from "./page-hero";
import { Results } from "./results";
import { FaqList } from "./faq-list";
import { CtaBand } from "./cta-band";
import { TutorSearchForm } from "@/components/tutors/tutor-search-form";
import { Section, SectionHeading, Container } from "@/components/ui/container";
import type { Category } from "@/lib/categories";
import { areaOptions, labelOf, pick, subjectOptions, modeOptions } from "@/lib/reference";
import { getTutors, searchTutors } from "@/lib/tutors";

type Raw = Record<string, string | string[] | undefined>;

export async function CategoryPage({ category: c, searchParams: rawParams }: { category: Category; searchParams: Promise<Raw> }) {
  const searchParams = await rawParams;
  const subjectChoices = subjectOptions.filter((s) => c.subjects.includes(s.id));
  const filters = {
    subject: pick(subjectChoices, searchParams.subject),
    area: pick(areaOptions, searchParams.area),
    mode: c.match.mode ?? pick(modeOptions, searchParams.mode),
  };
  const pool = (await getTutors()).filter(
    (t) =>
      (!c.match.curricula || c.match.curricula.some((x) => t.curricula.includes(x))) &&
      (!c.match.classes || c.match.classes.some((x) => t.classes.includes(x))) &&
      (!c.match.mode || t.modes.includes(c.match.mode)),
  );
  const results = searchTutors(filters, pool);

  return (
    <>
      <PageHero title={c.title} intro={c.intro} crumb={c.navLabel} />

      <Section labelledBy="browse">
        <SectionHeading id="browse" title="Browse tutors" intro="Narrow the list by subject and area." />
        <div className="mt-6 space-y-6">
          <TutorSearchForm values={filters} action={c.path} idPrefix="cat" subjects={subjectChoices}
            fields={c.match.mode ? ["subject", "area"] : ["subject", "area", "mode"]} />
          <Results tutors={results} resetHref={c.path} />
        </div>
      </Section>

      <Section tone="tint" labelledBy="subjects">
        <SectionHeading id="subjects" title="Subjects you can find" />
        <ul className="mt-6 flex flex-wrap gap-2">
          {c.subjects.map((s) => (
            <li key={s}>
              <Link href={`/find-a-tutor?subject=${s}`} className="inline-flex min-h-10 items-center rounded-full border border-line bg-white px-4 font-medium hover:border-brand hover:text-brand">
                {labelOf(subjectOptions, s)}
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section labelledBy="who">
        <Container className="!px-0 grid gap-10 md:grid-cols-2">
          <div>
            <h2 id="who" className="text-2xl sm:text-3xl">Who this is for</h2>
            <ul className="mt-4 space-y-3">{c.audience.map((a) => <li key={a} className="flex gap-3"><CheckCircle2 className="mt-1 shrink-0 text-brand" size={20} aria-hidden="true" /><span>{a}</span></li>)}</ul>
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl">Before you choose a tutor</h2>
            <ul className="mt-4 space-y-3">{c.tips.map((a) => <li key={a} className="flex gap-3"><CheckCircle2 className="mt-1 shrink-0 text-brand" size={20} aria-hidden="true" /><span>{a}</span></li>)}</ul>
          </div>
        </Container>
      </Section>

      <Section tone="tint" labelledBy="faq-cat">
        <SectionHeading id="faq-cat" title="Common questions" />
        <div className="mt-6 max-w-3xl"><FaqList items={c.faqs} /></div>
        <p className="mt-4"><Link href="/faq" className="font-semibold text-brand hover:underline">Read all FAQs</Link></p>
      </Section>

      <CtaBand title="Teach this level?" text="Register your interest as a tutor. Profiles go live only after review." primary={{ href: "/become-a-tutor", label: "Become a tutor" }} secondary={{ href: "/find-a-tutor", label: "Search all tutors" }} />
    </>
  );
}
