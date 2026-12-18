import type { Metadata } from "next";
import Link from "next/link";
import { DocumentsForm } from "@/components/teacher/documents-form";
import { EducationForm } from "@/components/teacher/education-form";
import { ExperienceForm } from "@/components/teacher/experience-form";
import { OnboardingShell, StepNav } from "@/components/teacher/onboarding-shell";
import { PersonalForm } from "@/components/teacher/personal-form";
import { PreferencesForm } from "@/components/teacher/preferences-form";
import { ReviewPanel } from "@/components/teacher/review-panel";
import { StatusPill } from "@/components/teacher/status-pill";
import { PageHero } from "@/components/sections/page-hero";
import { Container } from "@/components/ui/container";
import { requireRole } from "@/lib/auth/session";
import { publicAvatarUrl } from "@/lib/supabase/storage";
import { loadSnapshot } from "@/lib/teacher/data";
import { STATUS_INFO, STEPS, firstIncompleteStep, isEditableStatus, isLockedStatus, parseStep, stepProgress } from "@/lib/teacher/rules";

export const metadata: Metadata = { title: "Teacher onboarding", robots: { index: false, follow: false } };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("teacher");
  const snap = await loadSnapshot(profile.id);
  if (!snap) {
    return (
      <Container className="max-w-xl py-12">
        <p role="alert" className="rounded-xl bg-demo-bg px-4 py-3 text-demo-fg">Your tutor profile could not be found. Please contact us.</p>
      </Container>
    );
  }

  const t = snap.teacher;
  const status = t.verification_status;
  const step = parseStep((await searchParams).step) ?? firstIncompleteStep(snap);
  const progress = stepProgress(snap);
  const profileLocked = isLockedStatus(status);
  const submissionLocked = !isEditableStatus(status);
  const approved = status === "approved";
  const stepInfo = STEPS.find((s) => s.n === step)!;
  const groups = progress.map((p) => ({ n: p.n, label: p.label, problems: p.problems }));

  return (
    <>
      <PageHero title="Teacher onboarding" intro="Complete each step. Your progress is saved when you press save, so you can stop and come back any time." crumb="Onboarding">
        <div className="flex flex-wrap items-center gap-3"><StatusPill status={status} /><span className="text-muted">{STATUS_INFO[status].message}</span></div>
      </PageHero>
      <Container className="space-y-8 py-10">
        <p><Link href="/dashboard/teacher" className="font-semibold text-brand hover:underline">← Back to dashboard</Link></p>
        <OnboardingShell>
          <div className="space-y-8">
            <StepNav current={step} steps={progress.map((p) => ({ n: p.n, label: p.label, done: p.done }))} />
            <h2 className="sr-only">Step {step}: {stepInfo.label}</h2>

            {step === 1 && (
              <PersonalForm userId={profile.id} email={snap.person.email ?? ""} fullName={snap.person.full_name ?? ""} phone={snap.person.phone ?? ""}
                displayName={t.display_name ?? ""} area={t.area ?? ""} gender={t.gender ?? ""} bio={t.bio ?? ""} avatarUrl={publicAvatarUrl(t.avatar_path)}
                locked={profileLocked} approved={approved} />
            )}
            {step === 2 && (
              <EducationForm highest={t.highest_qualification ?? ""} qualifications={snap.qualifications} profileLocked={profileLocked} listLocked={submissionLocked} approved={approved} />
            )}
            {step === 3 && (
              <ExperienceForm years={t.experience_years} subjects={t.subjects} classes={t.classes} curricula={t.curricula}
                approach={t.teaching_approach ?? ""} description={t.experience_description ?? ""} locked={profileLocked} approved={approved} />
            )}
            {step === 4 && (
              <PreferencesForm modes={t.modes} teachingAreas={t.teaching_areas} days={t.available_days} times={t.available_times}
                feeAmount={t.fee_amount} feeBasis={t.fee_basis ?? ""} showFee={t.show_fee} maxTravelKm={t.max_travel_km} locked={profileLocked} approved={approved} />
            )}
            {step === 5 && (
              <div className="space-y-8">
                <DocumentsForm userId={profile.id} documents={snap.documents} canEdit={!submissionLocked}
                  lockedReason={profileLocked ? "Your application is being reviewed, so documents can’t be changed right now." : "Your profile is approved, so documents are locked. If something needs correcting, contact us."} />
                {!submissionLocked ? <ReviewPanel groups={groups} canSubmit /> : (
                  <p role="note" className="rounded-xl bg-tint px-4 py-3 text-muted">{STATUS_INFO[status].message}</p>
                )}
              </div>
            )}
          </div>
        </OnboardingShell>
      </Container>
    </>
  );
}
