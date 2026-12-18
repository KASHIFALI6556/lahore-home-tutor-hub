import Link from "next/link";
import { ArrowRight, Laptop, MapPin, ShieldCheck, Wallet } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container, Section, SectionHeading } from "@/components/ui/container";
import { TutorSearchForm } from "@/components/tutors/tutor-search-form";
import { TutorGrid } from "@/components/tutors/tutor-card";
import { Steps, parentSteps } from "@/components/sections/steps";
import { TrustSection } from "@/components/sections/trust";
import { FaqList } from "@/components/sections/faq-list";
import { CtaBand } from "@/components/sections/cta-band";
import { categories } from "@/lib/categories";
import { faqs } from "@/lib/faq";
import { areaOptions } from "@/lib/reference";
import { getTutors } from "@/lib/tutors";
import { site } from "@/lib/site";

const promises = [
  { icon: ShieldCheck, title: "Reviewed before listed", text: "A Verified badge appears only after our team approves a tutor." },
  { icon: MapPin, title: "Close to home", text: "Search by area of Lahore, or choose live online lessons." },
  { icon: Wallet, title: "Clear fees", text: "You agree the monthly fee with the tutor. Our placement fee is explained up front." },
  { icon: Laptop, title: "Every board", text: "Punjab, Federal, O Level, A Level, IGCSE and private school syllabuses." },
];

// Re-check the database every 5 minutes so newly approved tutors appear without a redeploy.
export const revalidate = 300;

export default async function HomePage() {
  const featured = (await getTutors()).slice(0, 3);
  const featuredAreDemo = featured.every((t) => t.status === "demo");
  return (
    <>
      <section className="border-b border-line bg-tint" aria-labelledby="hero-title">
        <Container className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <h1 id="hero-title" className="text-4xl sm:text-5xl lg:text-[3.4rem]">Find the Right Home Tutor for Your Child in Lahore</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">Reviewed tutors for Classes 1 to 12, O Level, A Level, IGCSE and board exams. Lessons at your home or live online.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/find-a-tutor">Find a Tutor</ButtonLink>
              <ButtonLink href="/become-a-tutor" variant="outline">Become a Tutor</ButtonLink>
            </div>
          </div>
          <TutorSearchForm variant="hero" idPrefix="hero" values={{}} fields={["class", "subject", "curriculum", "area"]} />
        </Container>
      </section>

      <section aria-label="Our promises" className="border-b border-line">
        <Container>
          <ul className="grid gap-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
            {promises.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon className="mt-1 shrink-0 text-brand" aria-hidden="true" />
                <div><h2 className="!font-sans text-base font-semibold">{title}</h2><p className="text-sm text-muted">{text}</p></div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <Section labelledBy="levels">
        <SectionHeading id="levels" title="Tutors for every level" intro="Pick the programme your child is studying and see tutors who teach it." />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <li key={c.key}>
              <Link href={c.path} className="group flex h-full flex-col rounded-2xl border border-line border-t-4 border-t-brand bg-white p-6 shadow-card hover:border-brand">
                <h3 className="text-2xl">{c.navLabel.replace(" tutors", "")}</h3>
                <p className="mt-2 flex-1 text-muted">{c.summary}</p>
                <span className="mt-4 inline-flex items-center gap-1 font-semibold text-brand">Browse <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-1" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {featured.length > 0 && (
        <Section tone="tint" labelledBy="featured">
          <SectionHeading id="featured" title="Featured tutors" intro={featuredAreDemo ? "These three cards are demo profiles that show how real tutor profiles will look. Verified tutors appear here once teachers have been reviewed and approved." : "Tutors our team has reviewed and approved."} />
          <div className="mt-10"><TutorGrid tutors={featured} /></div>
          <p className="mt-6"><Link href="/find-a-tutor" className="font-semibold text-brand hover:underline">Search all tutors</Link></p>
        </Section>
      )}

      <Section labelledBy="how">
        <SectionHeading id="how" title="How it works for parents" />
        <div className="mt-10"><Steps steps={parentSteps} /></div>
        <p className="mt-6"><Link href="/how-it-works" className="font-semibold text-brand hover:underline">See the full process</Link></p>
      </Section>

      <TrustSection />

      <Section labelledBy="areas">
        <SectionHeading id="areas" title="Areas of Lahore we cover" intro="Choose an area to see tutors who teach nearby." />
        <ul className="mt-6 flex flex-wrap gap-2">
          {areaOptions.map((a) => (
            <li key={a.id}><Link href={`/find-a-tutor?area=${a.id}`} className="inline-flex min-h-10 items-center rounded-full border border-line px-4 font-medium hover:border-brand hover:text-brand">{a.label}</Link></li>
          ))}
        </ul>
      </Section>

      <Section tone="tint" labelledBy="faq">
        <SectionHeading id="faq" title="Frequently asked questions" />
        <div className="mt-8 max-w-3xl"><FaqList items={faqs.slice(0, 5)} /></div>
        <p className="mt-5"><Link href="/faq" className="font-semibold text-brand hover:underline">Read all {faqs.length} questions</Link></p>
      </Section>

      <CtaBand title="Teach in Lahore?" text={`Tutors keep the full fee from month two. The placement fee is ${site.firstMonthFeePercent}% of the first month only.`} primary={{ href: "/become-a-tutor", label: "Become a Tutor" }} secondary={{ href: "/contact", label: "Contact us" }} />
    </>
  );
}
