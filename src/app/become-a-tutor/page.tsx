import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { FeeCalculator } from "@/components/forms/fee-calculator";
import { PageHero } from "@/components/sections/page-hero";
import { Steps, tutorSteps } from "@/components/sections/steps";
import { TrustSection } from "@/components/sections/trust";
import { CtaBand } from "@/components/sections/cta-band";
import { ButtonLink } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/container";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Become a Tutor in Lahore", description: "Apply to teach on Lahore Home Tutor Hub. See requirements, the verification process and how our placement fee works." };

const needs = ["A CNIC for identity verification (private, never shown publicly)", "Degree and qualification documents", "The subjects, classes and curricula you teach", "Your general area of Lahore and whether you teach at home, online or both", "A short, honest profile of your teaching experience"];

export default function BecomeTutorPage() {
  return (
    <>
      <PageHero title="Become a tutor" intro="Reach families in Lahore who are looking for a reviewed tutor. Your public profile goes live only after our team approves it." crumb="Become a tutor">
        <ButtonLink href="/register?role=teacher">Register as a tutor</ButtonLink>
      </PageHero>
      <Section labelledBy="needs">
        <SectionHeading id="needs" title="What you’ll need" />
        <ul className="mt-6 max-w-2xl space-y-3">{needs.map((n) => <li key={n} className="flex gap-3"><CheckCircle2 className="mt-1 shrink-0 text-brand" size={20} aria-hidden="true" /><span>{n}</span></li>)}</ul>
      </Section>
      <Section tone="tint" labelledBy="steps"><SectionHeading id="steps" title="How becoming a tutor works" /><div className="mt-10"><Steps steps={tutorSteps} /></div></Section>
      <Section labelledBy="fees">
        <SectionHeading id="fees" title="How our placement fee works" intro={`When we place you with a family, our fee is ${site.firstMonthFeePercent}% of the first month’s tuition fee. From the second month you receive the full fee. Try your own numbers.`} />
        <div className="mt-8 max-w-3xl"><FeeCalculator /></div>
      </Section>
      <TrustSection />
      <CtaBand title="Ready to apply?" text="Create a tutor account now. Document upload and profile review open in the next release. Read the FAQ or contact us with questions." primary={{ href: "/register?role=teacher", label: "Register as a tutor" }} secondary={{ href: "/faq", label: "Read the FAQ" }} />
    </>
  );
}
