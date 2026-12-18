import { FileCheck2, Lock, ScanFace, UserCheck } from "lucide-react";
import { Section, SectionHeading } from "@/components/ui/container";

const checks = [
  { icon: ScanFace, title: "Identity check", text: "We review the tutor’s CNIC. It is stored privately and never shown on any public page." },
  { icon: FileCheck2, title: "Qualification documents", text: "Degrees and certificates are uploaded to private storage and reviewed by our team." },
  { icon: UserCheck, title: "Profile review", text: "We read the profile for accuracy: subjects, classes, curricula, experience and general area." },
  { icon: Lock, title: "Approval before listing", text: "Only after approval does a tutor appear as Verified. Rejected or suspended tutors are not shown." },
];

export function TrustSection() {
  return (
    <Section tone="navy" labelledBy="trust">
      <SectionHeading id="trust" tone="dark" title="How a tutor earns the Verified badge" intro="The badge is not automatic and cannot be bought. It appears only after every step below is complete." />
      <ul className="mt-10 grid gap-6 sm:grid-cols-2">
        {checks.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4 rounded-2xl border border-white/15 bg-white/5 p-5">
            <Icon className="mt-1 shrink-0 text-blue-300" aria-hidden="true" />
            <div><h3 className="text-xl !text-white">{title}</h3><p className="mt-1 text-blue-100">{text}</p></div>
          </li>
        ))}
      </ul>
      <p className="mt-8 max-w-3xl text-blue-100">
        What we never show publicly: CNIC numbers, qualification documents, private phone numbers or home addresses. Parents’ full addresses are also kept private.
      </p>
    </Section>
  );
}
