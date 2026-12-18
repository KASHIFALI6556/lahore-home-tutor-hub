import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/sections/page-hero";
import { Results } from "@/components/sections/results";
import { TutorSearchForm } from "@/components/tutors/tutor-search-form";
import { Container } from "@/components/ui/container";
import { getTutors, parseFilters, searchTutors } from "@/lib/tutors";

export const metadata: Metadata = { title: "Find a Home Tutor in Lahore", description: "Search tutors by class, subject, curriculum and area in Lahore." };

type Raw = Record<string, string | string[] | undefined>;

async function Search({ searchParams }: { searchParams: Promise<Raw> }) {
  const filters = parseFilters(await searchParams);
  const results = searchTutors(filters, await getTutors());
  return (
    <Container className="space-y-6 py-10">
      <TutorSearchForm values={filters} />
      <Results tutors={results} resetHref="/find-a-tutor" />
    </Container>
  );
}

export default function FindTutorPage({ searchParams }: { searchParams: Promise<Raw> }) {
  return (
    <>
      <PageHero title="Find a Home Tutor in Lahore" intro="Filter by class, subject, curriculum, area and home or online lessons." crumb="Find a tutor" />
      <Suspense fallback={<p className="px-4 py-16 text-center text-muted">Loading tutors…</p>}>
        <Search searchParams={searchParams} />
      </Suspense>
    </>
  );
}
