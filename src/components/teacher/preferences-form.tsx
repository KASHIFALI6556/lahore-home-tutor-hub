"use client";

import { CheckGroup, LockedNotice, SaveBar, SelectField, TField, Visibility, selectedFrom, valueFrom } from "./fields";
import { useStepForm } from "./onboarding-shell";
import { savePreferencesAction } from "@/lib/teacher/actions";
import { areaOptions, modeOptions } from "@/lib/reference";
import { DAYS, FEE_BASES, TIMES } from "@/lib/teacher/rules";

type Props = {
  modes: string[]; teachingAreas: string[]; days: string[]; times: string[];
  feeAmount: number | null; feeBasis: string; showFee: boolean; maxTravelKm: number | null; locked: boolean; approved: boolean;
};

export function PreferencesForm({ modes, teachingAreas, days, times, feeAmount, feeBasis, showFee, maxTravelKm, locked, approved }: Props) {
  const { state, formAction, onChange } = useStepForm(savePreferencesAction);
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  const showFeeChecked = v && "showFee" in v ? v.showFee === "on" : showFee;
  return (
    <div className="space-y-8">
      {locked && <LockedNotice>Your application is being reviewed, so this step can’t be edited right now.</LockedNotice>}
      {approved && <LockedNotice>Your profile is approved. Changing where or how you teach sends it back for review and hides it from tutor listings until it is approved again.</LockedNotice>}
      <form action={formAction} onChange={onChange} className="space-y-6 rounded-2xl border border-line bg-white p-6 shadow-card">
        <fieldset disabled={locked} className="space-y-6">
          <legend className="text-2xl">Tuition preferences</legend>
          <CheckGroup name="modes" legend={<>How do you want to teach? <Visibility kind="public" /></>} options={modeOptions} selected={selectedFrom(v, "modes", modes)} error={fe.modes} columns="sm:grid-cols-2" />
          <CheckGroup name="teachingAreas" legend={<>Areas where you can teach at home <Visibility kind="public" /></>} options={areaOptions} selected={selectedFrom(v, "teachingAreas", teachingAreas)} error={fe.teachingAreas} hint="Required if you offer home tuition. Skip if you teach online only." />
          <TField id="f-travel" name="maxTravelKm" label={<>Maximum travel distance in km (optional) <Visibility kind="private" /></>} numeric maxLength={2} required={false} defaultValue={valueFrom(v, "maxTravelKm", maxTravelKm)} error={fe.maxTravelKm} hint="Only used for home tuition." />
          <CheckGroup name="days" legend={<>Days you are available <Visibility kind="private" /></>} options={DAYS} selected={selectedFrom(v, "days", days)} error={fe.days} columns="grid-cols-4 sm:grid-cols-7" />
          <CheckGroup name="times" legend={<>Times of day <Visibility kind="private" /></>} options={TIMES} selected={selectedFrom(v, "times", times)} error={fe.times} columns="sm:grid-cols-3" />
          <div className="grid gap-5 sm:grid-cols-2">
            <TField id="f-fee" name="feeAmount" label="Expected fee (PKR)" numeric maxLength={6} defaultValue={valueFrom(v, "feeAmount", feeAmount)} error={fe.feeAmount} />
            <SelectField id="f-basis" name="feeBasis" label="Fee is charged" options={FEE_BASES} defaultValue={valueFrom(v, "feeBasis", feeBasis)} error={fe.feeBasis} placeholder="Choose one" />
          </div>
          <label className="flex gap-3 text-[15px]">
            <input type="checkbox" name="showFee" defaultChecked={showFeeChecked} className="mt-1 h-4 w-4 accent-[var(--color-brand)]" />
            <span>Show my expected fee on my public profile <Visibility kind="public" /><span className="block text-sm text-muted">If unticked, parents will not see your fee. Our team still sees it.</span></span>
          </label>
        </fieldset>
        {!locked && <SaveBar state={state} />}
      </form>
    </div>
  );
}
