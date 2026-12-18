import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/sections/page-hero";
import { RequestWizard } from "@/components/requests/request-wizard";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { getMyRequest, type PrivateRow, type RequestRow } from "@/lib/requests/data";
import { emptyDraft, type RequestDraft } from "@/lib/requests/rules";
import { isUuid } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Create a tuition request", robots: { index: false, follow: false } };

/** "Start from an earlier request": copies the parent's OWN request so they can adjust it. */
function draftFrom(r: RequestRow, p: PrivateRow | null): Partial<RequestDraft> {
  return {
    student: p?.student_display_name ?? "", school: p?.school_name ?? "", classId: r.class_or_grade, curriculum: r.curriculum, subjects: r.subjects,
    goals: r.learning_goals ?? "", mode: r.preferred_mode, areas: r.preferred_areas, address: p?.address ?? "", days: r.preferred_days, times: r.preferred_time_slots,
    budgetMin: r.budget_min ? String(r.budget_min) : "", budgetMax: String(r.budget_max), budgetBasis: r.budget_basis, gender: r.preferred_tutor_gender ?? "",
    extra: r.additional_requirements ?? "", parentName: p?.parent_name ?? "", phone: p?.contact_phone ?? "", contactMethod: p?.contact_method ?? "",
  };
}

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("parent");
  const from = (await searchParams).from;
  const fromId = Array.isArray(from) ? from[0] : from;
  const earlier = isUuid(fromId) ? await getMyRequest(fromId) : null;

  const prefill = emptyDraft({
    parentName: profile.full_name ?? "", phone: profile.phone ?? "", ...(earlier ? draftFrom(earlier.request, earlier.priv) : {}),
  });

  return (
    <>
      <PageHero title="Create a tuition request" intro="Four short steps. You can review everything before you submit." crumb="New request" />
      <Container className="max-w-3xl space-y-4 py-10">
        <p><Link href="/dashboard/parent" className="font-semibold text-brand hover:underline">← Back to dashboard</Link></p>
        {earlier && <p role="note" className="rounded-xl bg-tint px-4 py-3 text-muted">Started from request {earlier.request.reference}. Change what you need and submit. The earlier request stays as it is until you cancel it.</p>}
        <RequestWizard prefill={prefill} email={profile.email ?? ""} />
      </Container>
    </>
  );
}
