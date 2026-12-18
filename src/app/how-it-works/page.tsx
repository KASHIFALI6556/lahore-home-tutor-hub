import type { Metadata } from "next";
import { PageHero } from "@/components/sections/page-hero";
import { Steps, parentSteps, tutorSteps } from "@/components/sections/steps";
import { CtaBand } from "@/components/sections/cta-band";
import { Section, SectionHeading } from "@/components/ui/container";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "How It Works", description: "How parents find a tutor and how tutors join Lahore Home Tutor Hub." };

export default function HowItWorksPage() {
  return (
    <>
      <PageHero title="How it works" intro="A simple process for families and tutors, with a review step before any tutor is listed." crumb="How it works" />
      <Section labelledBy="parents"><SectionHeading id="parents" title="For parents" /><div className="mt-8"><Steps steps={parentSteps} /></div></Section>
      <Section tone="tint" labelledBy="tutors"><SectionHeading id="tutors" title="For tutors" /><div className="mt-8"><Steps steps={tutorSteps} /></div></Section>
      <Section labelledBy="fee">
        <SectionHeading id="fee" title="What it costs" />
        <p className="mt-4 max-w-2xl text-muted">You agree the monthly tuition fee with the tutor. Our placement fee is {site.firstMonthFeePercent}% of the first month’s fee. For example, on PKR 20,000 a month, the fee is PKR 10,000 and the tutor receives PKR 10,000 for that first month. From month two, the tutor receives the full PKR 20,000. Payment terms are confirmed when a placement is agreed.</p>
      </Section>
      <CtaBand title="Start with a search" text="See which tutors teach your child’s class and subject." primary={{ href: "/find-a-tutor", label: "Find a tutor" }} secondary={{ href: "/become-a-tutor", label: "Become a tutor" }} />
    </>
  );
}
