import { site } from "./site";

export type Faq = { q: string; a: string };

export const faqs: Faq[] = [
  { q: "How do I find a tutor?", a: "Tell us the class, subject, curriculum and area. We shortlist tutors who match, and you choose the one you prefer. Tuition requests open when accounts go live." },
  { q: "Are the tutors verified?", a: "A tutor is shown as Verified only after our team has reviewed their identity and qualification documents and approved their profile. Profiles marked “Demo profile” are samples and are not real teachers." },
  { q: "What does it cost for parents?", a: "You agree the monthly tuition fee directly with the tutor. Our placement fee is described below and in the Terms. Please read those before you confirm a placement." },
  { q: "What is the placement fee?", a: `The platform’s placement fee is ${site.firstMonthFeePercent}% of the first month’s tuition fee. For example, on a monthly fee of PKR 20,000 the fee is PKR 10,000 and the tutor receives PKR 10,000 for that month. From the second month the tutor receives the full fee. The percentage is set by us and shown in the Terms.` },
  { q: "Do you offer home and online tuition?", a: "Yes. You can choose home tuition in your area of Lahore or live online lessons." },
  { q: "Which classes and boards do you cover?", a: "Classes 1 to 12, including O Level, A Level, IGCSE, Punjab Board, Federal Board and other boards, plus students from schools such as LGS and Beaconhouse." },
  { q: "Is my family’s information private?", a: "Your full address and phone number are never shown on public pages. Tutors see only what they need once a placement is agreed." },
  { q: "How do I become a tutor?", a: "Register as a teacher, upload your qualifications and ID for review, and complete your profile. Your public profile goes live only after our team approves it." },
  { q: "What if a tutor is not right for my child?", a: "Contact us. We can look at other tutors who match your request." },
];
