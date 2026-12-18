import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { classOptions, subjectOptions } from "@/lib/reference";

export const metadata: Metadata = { title: "Subjects and Classes", description: "Browse tutors by subject or class, from Class 1 to A Level." };

const chip = "inline-flex min-h-10 items-center rounded-full border border-line bg-white px-4 font-medium hover:border-brand hover:text-brand";

export default function SubjectsPage() {
  return (
    <>
      <PageHero title="Subjects and classes" intro="Choose a subject or a class to see matching tutors." crumb="Subjects and classes" />
      <Container className="space-y-12 py-12">
        <section aria-labelledby="by-class">
          <h2 id="by-class" className="text-3xl">By class</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {classOptions.map((c) => <li key={c.id}><Link className={chip} href={`/find-a-tutor?class=${c.id}`}>{c.label}</Link></li>)}
          </ul>
        </section>
        <section aria-labelledby="by-subject">
          <h2 id="by-subject" className="text-3xl">By subject</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {subjectOptions.map((s) => <li key={s.id}><Link className={chip} href={`/find-a-tutor?subject=${s.id}`}>{s.label}</Link></li>)}
          </ul>
        </section>
      </Container>
    </>
  );
}
