import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/legal-page";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms and conditions" crumb="Terms and conditions" sections={[
      { heading: "About the service", body: ["Lahore Home Tutor Hub connects parents with tutors. Tutors are independent teachers, not employees of the platform."] },
      { heading: "Accounts", body: ["You must give accurate information. Tutors must provide genuine identity and qualification documents. We may reject, suspend or remove accounts that break these terms."] },
      { heading: "Verification", body: ["A Verified badge means our team reviewed the tutor’s submitted documents and approved the profile. It is not a guarantee of teaching results. Parents should meet the tutor and decide whether the tutor suits their child."] },
      { heading: "Placement fee", body: [`The platform charges a placement fee of ${site.firstMonthFeePercent}% of the first month’s agreed tuition fee. For example, on PKR 20,000 the fee is PKR 10,000 and the tutor receives PKR 10,000 for that month, subject to the agreed payment terms. From the second month the tutor receives the full fee. We may change this percentage for future placements; a placement keeps the terms it was agreed under. [Confirm payment flow and refund rules after legal review.]`] },
      { heading: "Safety", body: ["For home tuition, parents should be present or nearby and report concerns to us immediately."] },
      { heading: "Liability", body: ["[Add limitation of liability and governing law (Pakistan) after legal review.]"] },
      { heading: "Changes", body: ["We may update these terms and will post the new version on this page."] },
    ]} />
  );
}
