import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { OpportunityCard } from "@/components/requests/opportunity-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { getConfirmedContact, getOpportunities } from "@/lib/requests/data";
import { scoreMatch, teacherActions, type ConfirmedContact } from "@/lib/requests/rules";
import { loadSnapshot } from "@/lib/teacher/data";

export const metadata: Metadata = { title: "Tuition opportunities", robots: { index: false, follow: false } };

export default async function OpportunitiesPage() {
  const profile = await requireRole("teacher");
  const snap = await loadSnapshot(profile.id);

  if (snap?.teacher.verification_status !== "approved") {
    return (
      <>
        <PageHero title="Tuition opportunities" crumb="Opportunities" />
        <Container className="max-w-xl space-y-4 py-12">
          <p role="note" className="rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">Opportunities are available once your tutor profile is approved. Complete your application and our team will review it.</p>
          <ButtonLink href="/dashboard/teacher">Back to dashboard</ButtonLink>
        </Container>
      </>
    );
  }

  const all = (await getOpportunities()).map((o) => ({ ...o, match: scoreMatch(o.flags) })).sort((a, b) => b.match.score - a.match.score);
  const needs = all.filter((o) => teacherActions(o.my_status, o.status).includes("interested") || teacherActions(o.my_status, o.status).includes("confirm"));
  const rest = all.filter((o) => !needs.includes(o));

  // Contact details are returned by the database only for confirmed arrangements with THIS tutor.
  const contacts: Record<string, ConfirmedContact | null> = {};
  await Promise.all(rest.filter((o) => o.status === "confirmed" && o.selected_me).map(async (o) => { contacts[o.id] = await getConfirmedContact(o.id); }));

  return (
    <>
      <PageHero title="Tuition opportunities" intro="Requests from parents that match your approved profile. You see only what you need to decide: class, subjects, general area, budget and timing." crumb="Opportunities" />
      <Container className="space-y-10 py-10">
        <p><Link href="/dashboard/teacher" className="font-semibold text-brand hover:underline">← Back to dashboard</Link></p>

        <section aria-labelledby="need-h">
          <h2 id="need-h" className="text-2xl">Needs your response ({needs.length})</h2>
          {needs.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-tint p-8 text-center text-muted">No open requests match your profile right now. New requests appear here as parents post them. Keeping your subjects, areas and availability up to date helps you match.</p>
          ) : <div className="mt-4 grid gap-5 lg:grid-cols-2">{needs.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>}
        </section>

        {rest.length > 0 && (
          <section aria-labelledby="mine-h">
            <h2 id="mine-h" className="text-2xl">Your responses ({rest.length})</h2>
            <div className="mt-4 grid gap-5 lg:grid-cols-2">{rest.map((o) => <OpportunityCard key={o.id} o={o} contact={contacts[o.id]} />)}</div>
          </section>
        )}
      </Container>
    </>
  );
}
