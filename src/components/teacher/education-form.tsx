"use client";

import { useFormStatus } from "react-dom";
import { FormAlert } from "@/components/forms/auth-fields";
import { buttonClass } from "@/components/ui/button";
import type { FormState } from "@/lib/auth/types";
import { LockedNotice, SaveBar, SelectField, TField, Visibility, valueFrom } from "./fields";
import { DeleteButton } from "./delete-button";
import { useStepForm } from "./onboarding-shell";
import { addQualificationAction, deleteQualificationAction, saveHighestQualificationAction } from "@/lib/teacher/actions";
import { HIGHEST_LEVELS, QUALIFICATION_LEVELS, labelFor, type QualificationRecord } from "@/lib/teacher/rules";

type Props = { highest: string; qualifications: QualificationRecord[]; profileLocked: boolean; listLocked: boolean; approved: boolean };

export function EducationForm({ highest, qualifications, profileLocked, listLocked, approved }: Props) {
  const main = useStepForm(saveHighestQualificationAction);
  const add = useStepForm(addQualificationAction);
  const av = add.state.values;
  const fe = add.state.fieldErrors ?? {};
  return (
    <div className="space-y-8">
      {profileLocked && <LockedNotice>Your application is being reviewed, so this step can’t be edited right now.</LockedNotice>}
      {approved && <LockedNotice>Your profile is approved, so qualifications and documents are locked. If something needs correcting, contact us. Changing your highest qualification sends your profile back for review.</LockedNotice>}

      <form action={main.formAction} onChange={main.onChange} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
        <fieldset disabled={profileLocked} className="space-y-5">
          <legend className="text-2xl">Highest qualification</legend>
          <SelectField id="e-highest" name="highest" label={<>Highest qualification completed <Visibility kind="public" /></>} options={HIGHEST_LEVELS}
            defaultValue={valueFrom(main.state.values, "highest", highest)} error={main.state.fieldErrors?.highest} placeholder="Choose one" />
        </fieldset>
        {!profileLocked && <SaveBar state={main.state} />}
      </form>

      <section aria-labelledby="quals-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
        <h2 id="quals-h" className="text-2xl">Your qualifications <Visibility kind="public" /></h2>
        <p className="mt-1 text-muted">Add each degree, diploma or teaching certificate (up to 10). Parents see the title, institution and year.</p>
        {qualifications.length === 0 ? (
          <p className="mt-4 rounded-xl bg-tint px-4 py-3 text-muted">No qualifications added yet. At least one is required.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {qualifications.map((q) => (
              <li key={q.id} className="flex items-start justify-between gap-4 py-3">
                <div>
                  <p className="font-semibold">{q.title}</p>
                  <p className="text-sm text-muted">{q.institution}{q.field_of_study ? ` · ${q.field_of_study}` : ""}{q.graduation_year ? ` · ${q.graduation_year}` : ""}</p>
                  <p className="text-sm text-muted">{labelFor(QUALIFICATION_LEVELS, q.level)}</p>
                </div>
                {!listLocked && <DeleteButton label={`Remove ${q.title}`} confirmText={`Remove “${q.title}”?`} run={() => deleteQualificationAction(q.id)} />}
              </li>
            ))}
          </ul>
        )}

        {!listLocked && (
          <form action={add.formAction} onChange={add.onChange} className="mt-6 space-y-5 border-t border-line pt-6">
            <h3 className="text-xl">Add a qualification</h3>
            <SelectField id="q-level" name="level" label="Type" options={QUALIFICATION_LEVELS} defaultValue={valueFrom(av, "level", "")} error={fe.level} placeholder="Choose a type" />
            <TField id="q-title" name="title" label="Degree or certificate title" defaultValue={valueFrom(av, "title", "")} error={fe.title} hint="For example: BSc Mathematics" maxLength={120} />
            <TField id="q-inst" name="institution" label="Institution" defaultValue={valueFrom(av, "institution", "")} error={fe.institution} maxLength={120} />
            <TField id="q-field" name="field" label="Field of study (optional)" defaultValue={valueFrom(av, "field", "")} error={fe.field} required={false} maxLength={120} />
            <TField id="q-year" name="year" label="Graduation year (optional)" defaultValue={valueFrom(av, "year", "")} error={fe.year} required={false} numeric maxLength={4} hint="Use the expected year if you are still studying." />
            <AddBar state={add.state} />
          </form>
        )}
      </section>
    </div>
  );
}

function AddBar({ state }: { state: FormState }) {
  const { pending } = useFormStatus();
  return (
    <div className="space-y-3">
      <FormAlert state={state} />
      <button type="submit" disabled={pending} className={buttonClass("primary")}>{pending ? "Adding…" : "Add qualification"}</button>
    </div>
  );
}
