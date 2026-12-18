"use client";

import { CheckGroup, LockedNotice, SaveBar, TField, TextAreaField, Visibility, selectedFrom, valueFrom } from "./fields";
import { useStepForm } from "./onboarding-shell";
import { saveExperienceAction } from "@/lib/teacher/actions";
import { classOptions, curriculumOptions, subjectOptions } from "@/lib/reference";

type Props = { years: number | null; subjects: string[]; classes: string[]; curricula: string[]; approach: string; description: string; locked: boolean; approved: boolean };

export function ExperienceForm({ years, subjects, classes, curricula, approach, description, locked, approved }: Props) {
  const { state, formAction, onChange } = useStepForm(saveExperienceAction);
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  return (
    <div className="space-y-8">
      {locked && <LockedNotice>Your application is being reviewed, so this step can’t be edited right now.</LockedNotice>}
      {approved && <LockedNotice>Your profile is approved. Changing public details here sends it back for review and hides it from tutor listings until it is approved again.</LockedNotice>}
      <form action={formAction} onChange={onChange} className="space-y-6 rounded-2xl border border-line bg-white p-6 shadow-card">
        <fieldset disabled={locked} className="space-y-6">
          <legend className="text-2xl">Teaching experience</legend>
          <TField id="x-years" name="years" label={<>Total teaching experience (years) <Visibility kind="public" /></>} numeric maxLength={2} defaultValue={valueFrom(v, "years", years)} error={fe.years} hint="Enter 0 if you are new to teaching." />
          <CheckGroup name="subjects" legend={<>Subjects you have taught <Visibility kind="public" /></>} options={subjectOptions} selected={selectedFrom(v, "subjects", subjects)} error={fe.subjects} />
          <CheckGroup name="classes" legend={<>Classes you have taught <Visibility kind="public" /></>} options={classOptions} selected={selectedFrom(v, "classes", classes)} error={fe.classes} columns="sm:grid-cols-3 lg:grid-cols-4" />
          <CheckGroup name="curricula" legend={<>Curriculum or board <Visibility kind="public" /></>} options={curriculumOptions} selected={selectedFrom(v, "curricula", curricula)} error={fe.curricula} columns="sm:grid-cols-2" />
          <TextAreaField id="x-approach" name="approach" label={<>Teaching approach (optional) <Visibility kind="public" /></>} rows={4} maxLength={800} defaultValue={valueFrom(v, "approach", approach)} error={fe.approach} hint="How do you help students learn? Up to 800 characters." />
          <TextAreaField id="x-desc" name="description" label={<>Previous teaching experience (optional) <Visibility kind="public" /></>} rows={4} maxLength={1000} defaultValue={valueFrom(v, "description", description)} error={fe.description} hint="Schools, academies or private tuition you have worked with. Up to 1,000 characters." />
        </fieldset>
        {!locked && <SaveBar state={state} />}
      </form>
    </div>
  );
}
