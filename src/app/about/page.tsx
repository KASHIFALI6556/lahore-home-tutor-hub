import type { Metadata } from "next";
import { PageHero } from "@/components/sections/page-hero";
import { CtaBand } from "@/components/sections/cta-band";
import { Section, SectionHeading } from "@/components/ui/container";

export const metadata: Metadata = { title: "About Us", description: "What Lahore Home Tutor Hub does and how we work." };

const values = [
  { t: "Verification first", d: "We list a tutor as Verified only after reviewing their identity and qualifications." },
  { t: "Privacy by default", d: "CNIC numbers, documents, phone numbers and addresses are never shown publicly." },
  { t: "Honest information", d: "We don’t publish invented reviews or credentials. Sample content is always labelled." },
  { t: "Fair, clear fees", d: "Our placement fee is stated openly so parents and tutors know it before they agree." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero title="About Lahore Home Tutor Hub" intro="We help Lahore families find reviewed home and online tutors, and help good teachers reach students." crumb="About us" />
      <Section labelledBy="what">
        <SectionHeading id="what" title="What we do" />
        <p className="mt-4 max-w-2xl text-muted">Finding a good tutor often depends on word of mouth. We bring tutors together in one place, check their documents, and match them with families by class, subject, curriculum and area. We support students in Punjab Board, Federal Board, O Level, A Level and IGCSE programmes, including students at schools such as LGS and Beaconhouse.</p>
      </Section>
      <Section tone="tint" labelledBy="values">
        <SectionHeading id="values" title="How we work" />
        <ul className="mt-8 grid gap-5 sm:grid-cols-2">{values.map((v) => <li key={v.t} className="rounded-2xl border border-line bg-white p-6 shadow-card"><h3 className="text-xl">{v.t}</h3><p className="mt-2 text-muted">{v.d}</p></li>)}</ul>
      </Section>
      <CtaBand title="Talk to us" text="Questions from parents and tutors are welcome." primary={{ href: "/contact", label: "Contact us" }} secondary={{ href: "/how-it-works", label: "How it works" }} />
    </>
  );
}
