import type { Metadata } from "next";
import { FaqList } from "@/components/sections/faq-list";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { faqs } from "@/lib/faq";

export const metadata: Metadata = { title: "FAQ", description: "Answers to common questions from parents and tutors." };

export default function FaqPage() {
  return (
    <>
      <PageHero title="Frequently asked questions" crumb="FAQ" />
      <Container className="max-w-3xl py-12"><FaqList items={faqs} /></Container>
    </>
  );
}
