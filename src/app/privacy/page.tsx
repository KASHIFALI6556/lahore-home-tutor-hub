import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" crumb="Privacy policy" sections={[
      { heading: "What we collect", body: ["Parents: name, contact details, the child’s class, subject and curriculum, and the general area for tuition. Tutors: name, contact details, qualifications, teaching profile, CNIC and uploaded documents."] },
      { heading: "What is public and what is private", body: ["Public tutor profiles show only a display name, subjects, classes, curricula, experience and general area. CNIC numbers, documents, phone numbers and full addresses are never shown publicly. Documents are stored in private storage and are visible only to authorised staff."] },
      { heading: "How we use information", body: ["We use information to verify tutors, match families with tutors, manage placements and fees, and contact you about your account or request."] },
      { heading: "Sharing", body: ["We share a parent’s details with a tutor only when needed to arrange an agreed placement. We do not sell personal information."] },
      { heading: "Keeping information", body: ["We keep information only as long as needed for the purposes above or as the law requires. [Insert retention periods after legal review.]"] },
      { heading: "Your choices", body: ["You can ask to see, correct or delete your information by contacting us. [Add process and timelines after legal review.]"] },
      { heading: "Contact", body: ["Use the Contact page for privacy questions."] },
    ]} />
  );
}
