"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/forms/auth-fields";
import { buttonClass } from "@/components/ui/button";
import { normalizePkMobile } from "@/lib/auth/validation";
import { formatPKR } from "@/lib/format";
import { areaOptions, classOptions, curriculumOptions, labelOf, subjectOptions } from "@/lib/reference";
import { createRequestAction } from "@/lib/requests/actions";
import {
  CONTACT_METHODS, GENDER_PREFS, REQUEST_BASES, REQUEST_DAYS, REQUEST_MODES, REQUEST_TIMES, STEP_LABELS, labelIn, validateStep,
  type Errors, type RequestDraft,
} from "@/lib/requests/rules";

const ctx = {
  ref: { areas: areaOptions.map((o) => o.id), subjects: subjectOptions.map((o) => o.id), classes: classOptions.map((o) => o.id), curricula: curriculumOptions.map((o) => o.id) },
  normalizePhone: normalizePkMobile,
};
type Opt = { id: string; label: string };
type Step = 1 | 2 | 3 | 4;

function Choices({ legend, options, value, onChange, error, hint, cols = "sm:grid-cols-2 lg:grid-cols-3" }: {
  legend: ReactNode; options: Opt[]; value: string[]; onChange: (v: string[]) => void; error?: string; hint?: string; cols?: string;
}) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${cols}`}>
        {options.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-[15px] has-[:checked]:border-brand has-[:checked]:bg-tint">
            <input type="checkbox" checked={value.includes(o.id)} onChange={() => toggle(o.id)} className="h-4 w-4 accent-[var(--color-brand)]" />
            {o.label}
          </label>
        ))}
      </div>
      {error ? <p role="alert" className="mt-1 text-sm text-red-700">{error}</p> : hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </fieldset>
  );
}

function Radios({ name, legend, options, value, onChange, error, cols = "sm:grid-cols-3" }: {
  name: string; legend: ReactNode; options: Opt[]; value: string; onChange: (v: string) => void; error?: string; cols?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${cols}`}>
        {options.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-[15px] has-[:checked]:border-brand has-[:checked]:bg-tint">
            <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="h-4 w-4 accent-[var(--color-brand)]" />
            {o.label}
          </label>
        ))}
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}

export function RequestWizard({ prefill, email }: { prefill: RequestDraft; email: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<RequestDraft>(prefill);
  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const keyRef = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Warn before leaving with unsaved answers.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => { headingRef.current?.focus(); }, [step]);

  const set = <K extends keyof RequestDraft>(k: K, v: RequestDraft[K]) => { setDraft((d) => ({ ...d, [k]: v })); setDirty(true); };
  const goTo = (n: Step) => { setErrors({}); setServerError(""); setStep(n); };

  const next = () => {
    if (step === 4) return;
    const e = validateStep(step, draft, ctx);
    setErrors(e);
    if (Object.keys(e).length === 0) goTo((step + 1) as Step);
  };

  const submit = () => {
    if (pending || done) return; // no double submit
    keyRef.current ??= crypto.randomUUID(); // same key on retries, so one click can never create two requests
    const key = keyRef.current;
    setServerError("");
    start(async () => {
      const res = await createRequestAction(draft, key);
      if (res.ok) {
        setDone(true);
        setDirty(false);
        router.push(`/dashboard/parent/requests/${res.id}?created=${encodeURIComponent(res.reference)}`);
        return;
      }
      setServerError(res.error);
      if (res.fieldErrors) setErrors(res.fieldErrors);
      if (res.step) setStep(res.step);
    });
  };

  const home = draft.mode !== "online";
  const text = (id: string, label: string, k: keyof RequestDraft, o: { hint?: string; type?: "text" | "tel"; max?: number; numeric?: boolean } = {}) => (
    <Field id={id} label={label} error={errors[k]} hint={o.hint}>
      <input id={id} type={o.type ?? "text"} value={draft[k] as string} maxLength={o.max} inputMode={o.numeric ? "numeric" : undefined}
        onChange={(e) => set(k, e.target.value as never)} aria-invalid={errors[k] ? true : undefined} aria-describedby={errors[k] || o.hint ? `${id}-msg` : undefined} className={inputClass} />
    </Field>
  );
  const area = (id: string, label: string, k: "goals" | "extra" | "address", hint: string, max: number) => (
    <Field id={id} label={label} error={errors[k]} hint={hint}>
      <textarea id={id} rows={3} maxLength={max} value={draft[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={errors[k] ? true : undefined}
        aria-describedby={`${id}-msg`} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink" />
    </Field>
  );

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Steps">
        {STEP_LABELS.map((l, i) => (
          <li key={l} aria-current={step === i + 1 ? "step" : undefined}
            className={`rounded-xl border px-3 py-2 text-sm font-semibold ${step === i + 1 ? "border-brand bg-tint text-ink" : i + 1 < step ? "border-line bg-white text-ok-fg" : "border-line bg-white text-muted"}`}>
            {i + 1 < step ? "✓ " : `${i + 1}. `}{l}
          </li>
        ))}
      </ol>

      <div className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none">{step === 4 ? "Review your request" : `Step ${step}: ${STEP_LABELS[step - 1]}`}</h2>
        {serverError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-800">{serverError}</p>}

        {step === 1 && (
          <>
            <p className="text-muted">Tutors see your child’s class, subjects and goals, but <strong className="text-ink">never their name</strong>. Use a first name or nickname only.</p>
            {text("r-student", "Student’s first name or nickname", "student", { max: 40 })}
            {text("r-school", "School (optional)", "school", { max: 100, hint: "Kept private. Not shown to tutors until the tutoring is confirmed." })}
            <Field id="r-class" label="Class" error={errors.classId}>
              <select id="r-class" value={draft.classId} onChange={(e) => set("classId", e.target.value)} className={inputClass}><option value="">Choose a class</option>{classOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
            </Field>
            <Field id="r-curr" label="Curriculum or board" error={errors.curriculum}>
              <select id="r-curr" value={draft.curriculum} onChange={(e) => set("curriculum", e.target.value)} className={inputClass}><option value="">Choose one</option>{curriculumOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
            </Field>
            <Choices legend="Subjects that need tuition (up to 8)" options={subjectOptions} value={draft.subjects} onChange={(v) => set("subjects", v)} error={errors.subjects} />
            {area("r-goals", "Difficulties or learning goals (optional)", "goals", "For example: weak in algebra, preparing for board exams. Do not include phone numbers, emails or links.", 500)}
          </>
        )}

        {step === 2 && (
          <>
            <Radios name="mode" legend="Preferred teaching mode" options={REQUEST_MODES} value={draft.mode} onChange={(v) => set("mode", v)} error={errors.mode} />
            {home && <Choices legend="Preferred areas in Lahore (up to 5)" options={areaOptions} value={draft.areas} onChange={(v) => set("areas", v)} error={errors.areas} hint="Tutors see the general area only." />}
            {home && area("r-address", "Home address (optional)", "address", "Only add this if it is needed to arrange lessons. It stays private and is shared only after you and the tutor both confirm.", 300)}
            <Choices legend="Preferred days" options={REQUEST_DAYS} value={draft.days} onChange={(v) => set("days", v)} error={errors.days} cols="grid-cols-4 sm:grid-cols-7" />
            <Choices legend="Preferred time slots" options={REQUEST_TIMES} value={draft.times} onChange={(v) => set("times", v)} error={errors.times} cols="sm:grid-cols-3" />
            <div className="grid gap-5 sm:grid-cols-3">
              {text("r-bmin", "Lowest budget (optional, PKR)", "budgetMin", { numeric: true, max: 6 })}
              {text("r-bmax", "Highest budget (PKR)", "budgetMax", { numeric: true, max: 6 })}
              <Field id="r-basis" label="Budget is per" error={errors.budgetBasis}>
                <select id="r-basis" value={draft.budgetBasis} onChange={(e) => set("budgetBasis", e.target.value)} className={inputClass}><option value="">Choose one</option>{REQUEST_BASES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
              </Field>
            </div>
            <Radios name="gender" legend="Preferred tutor (optional)" options={GENDER_PREFS} value={draft.gender} onChange={(v) => set("gender", v)} error={errors.gender} />
            {area("r-extra", "Anything else tutors should know (optional)", "extra", "Do not include phone numbers, emails or links.", 500)}
          </>
        )}

        {step === 3 && (
          <>
            <p className="text-muted">These details are <strong className="text-ink">private</strong>. Tutors browsing requests never see them. If you select a tutor and they confirm, your name and phone number are shared with that tutor only.</p>
            {text("r-pname", "Parent or guardian name", "parentName", { max: 100 })}
            {text("r-phone", "Mobile number", "phone", { type: "tel", hint: "Pakistani mobile, for example 0300 1234567." })}
            <Radios name="method" legend="Preferred way to be contacted" options={CONTACT_METHODS} value={draft.contactMethod} onChange={(v) => set("contactMethod", v)} error={errors.contactMethod} />
            <p className="text-sm text-muted">Your account email ({email}) is used for your login. It is not shared with tutors.</p>
          </>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <Review title="Student" edit={() => goTo(1)} rows={[
              ["Name (private)", draft.student], ["School (private)", draft.school || "—"], ["Class", labelOf(classOptions, draft.classId)],
              ["Curriculum", labelOf(curriculumOptions, draft.curriculum)], ["Subjects", draft.subjects.map((s) => labelOf(subjectOptions, s)).join(", ")], ["Goals", draft.goals || "—"],
            ]} />
            <Review title="Requirements" edit={() => goTo(2)} rows={[
              ["Teaching mode", labelIn(REQUEST_MODES, draft.mode)], ["Areas", home ? draft.areas.map((a) => labelOf(areaOptions, a)).join(", ") : "Not needed (online)"],
              ["Address (private)", home ? draft.address || "—" : "—"], ["Days", draft.days.map((d) => labelIn(REQUEST_DAYS, d)).join(", ")],
              ["Times", draft.times.map((t) => labelIn(REQUEST_TIMES, t)).join(", ")],
              ["Budget", `${draft.budgetMin ? `${formatPKR(Number(draft.budgetMin))} to ` : "Up to "}${formatPKR(Number(draft.budgetMax))} ${labelIn(REQUEST_BASES, draft.budgetBasis)}`],
              ["Tutor preference", labelIn(GENDER_PREFS, draft.gender) || "No preference"], ["Other", draft.extra || "—"],
            ]} />
            <Review title="Your contact (private)" edit={() => goTo(3)} rows={[["Name", draft.parentName], ["Mobile", draft.phone], ["Contact by", labelIn(CONTACT_METHODS, draft.contactMethod)]]} />
            <p className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">After you submit, approved tutors who match can see the class, subjects, area, days and budget. They cannot see anything marked private. Matching uses simple rules, not AI.</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {step > 1 && <button type="button" onClick={() => goTo((step - 1) as Step)} disabled={pending || done} className={buttonClass("outline")}>Back</button>}
          {step < 4 && <button type="button" onClick={next} className={buttonClass("primary")}>Continue</button>}
          {step === 4 && <button type="button" onClick={submit} disabled={pending || done} className={buttonClass("primary")}>{pending || done ? "Submitting…" : "Submit request"}</button>}
        </div>
      </div>
    </div>
  );
}

function Review({ title, rows, edit }: { title: string; rows: [string, string][]; edit: () => void }) {
  return (
    <section aria-label={title} className="rounded-xl border border-line p-4">
      <div className="flex items-center justify-between gap-3"><h3 className="text-lg">{title}</h3><button type="button" onClick={edit} className="text-sm font-semibold text-brand hover:underline">Edit<span className="sr-only"> {title}</span></button></div>
      <dl className="mt-2 space-y-1.5 text-[15px]">{rows.map(([k, v]) => <div key={k} className="grid gap-x-3 sm:grid-cols-[10rem_1fr]"><dt className="font-semibold">{k}</dt><dd className="break-words text-muted">{v}</dd></div>)}</dl>
    </section>
  );
}
