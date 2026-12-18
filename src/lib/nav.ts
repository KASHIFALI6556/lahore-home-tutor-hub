import { categories } from "./categories";

export const mainNav = [
  { href: "/find-a-tutor", label: "Find a tutor" },
  { href: "/subjects", label: "Subjects and classes" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/become-a-tutor", label: "Become a tutor" },
];

export const curriculaNav = categories.map((c) => ({ href: c.path, label: c.navLabel }));

export const footerGroups = [
  { title: "For parents", links: [{ href: "/find-a-tutor", label: "Find a tutor" }, { href: "/subjects", label: "Subjects and classes" }, { href: "/how-it-works", label: "How it works" }, { href: "/faq", label: "FAQ" }] },
  { title: "Levels", links: curriculaNav },
  { title: "For tutors", links: [{ href: "/become-a-tutor", label: "Become a tutor" }, { href: "/register", label: "Register" }, { href: "/login", label: "Log in" }] },
  { title: "Company", links: [{ href: "/about", label: "About us" }, { href: "/contact", label: "Contact us" }, { href: "/privacy", label: "Privacy policy" }, { href: "/terms", label: "Terms and conditions" }] },
];
