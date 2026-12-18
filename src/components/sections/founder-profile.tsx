import fs from "node:fs";
import path from "node:path";
import { UserRound } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { site } from "@/lib/site";

/** Put the real photograph at public/images/kashif-ali-founder.jpg (see public/images/README.txt). */
const PHOTO_URL = "/images/kashif-ali-founder.jpg";
const PHOTO_FILE = path.join(process.cwd(), "public", "images", "kashif-ali-founder.jpg");

const FOUNDER = {
  name: "Kashif Ali",
  title: "CEO & Founder",
  designation: "Software Engineer",
  company: site.name, // one place to change if the brand name changes
  tagline: "A technology-enabled platform focused on connecting parents with suitable home tutors and making quality academic support more accessible in Lahore.",
  vision: "To simplify the search for qualified tutors, help students find the academic support they need, and create meaningful opportunities for educators across Lahore.",
};

export function FounderProfile() {
  // Shows the real photo when the file exists; otherwise an honest placeholder. Never a stock or generated portrait.
  const hasPhoto = fs.existsSync(PHOTO_FILE);
  return (
    <section aria-labelledby="founder-h" className="bg-tint py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 md:grid-cols-[minmax(0,320px)_1fr] md:gap-14">
        <div className="mx-auto w-full max-w-xs md:mx-0">
          {hasPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={PHOTO_URL} alt={`${FOUNDER.name}, CEO and Founder of ${FOUNDER.company}`} width={640} height={800}
              className="aspect-[4/5] w-full rounded-2xl border border-line object-cover shadow-card" />
          ) : (
            <div role="img" aria-label={`Photo of ${FOUNDER.name} coming soon`}
              className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line bg-white text-muted">
              <UserRound size={56} aria-hidden="true" />
              <span className="text-sm font-semibold">Photo coming soon</span>
            </div>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-brand">Meet the founder</p>
          <h2 id="founder-h" className="mt-1 text-4xl">{FOUNDER.name}</h2>
          <p className="mt-1 text-lg font-semibold">{FOUNDER.title}, {FOUNDER.company}</p>
          <p className="text-muted">{FOUNDER.designation}</p>
          <p className="mt-3 max-w-2xl text-muted">{FOUNDER.tagline}</p>

          <div className="mt-5 max-w-2xl space-y-4 text-[17px] leading-relaxed">
            <p>{FOUNDER.name} is a Software Engineer and the Founder of {FOUNDER.company}, a platform built to make quality home tuition more accessible to families. With a background in software development and a strong interest in education, he aims to connect parents with suitable tutors through a reliable, user-friendly digital experience.</p>
            <p>His vision is to simplify the search for qualified tutors, help students find the academic support they need, and create meaningful opportunities for educators. By bringing technology and education together, he is working to build a trusted platform that serves students, parents, and teachers across Lahore.</p>
          </div>

          <figure className="mt-6 max-w-2xl border-l-4 border-brand bg-white py-3 pl-5 pr-4">
            <figcaption className="text-sm font-semibold text-brand">Vision</figcaption>
            <p className="mt-1 text-[17px]">{FOUNDER.vision}</p>
          </figure>

          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/find-a-tutor">Find a tutor</ButtonLink>
            <ButtonLink href="#contact-form" variant="outline">Contact our team</ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
