import { Search } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { areaOptions, classOptions, curriculumOptions, modeOptions, subjectOptions, type Option } from "@/lib/reference";
import type { TutorFilters } from "@/lib/tutors";

function Select({ id, name, label, options, value, anyLabel }: { id: string; name: string; label: string; options: Option[]; value: string; anyLabel: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <select id={id} name={name} defaultValue={value}
        className="h-12 w-full rounded-xl border border-line bg-white px-3 text-base text-ink">
        <option value="">{anyLabel}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </div>
  );
}

type Props = {
  values: TutorFilters;
  action?: string;
  variant?: "hero" | "page";
  idPrefix?: string;
  /** Hide class/curriculum when a category page already fixes them. */
  fields?: ("class" | "subject" | "curriculum" | "area" | "mode")[];
  subjects?: Option[];
};

/** Plain HTML GET form: works without JavaScript, and every filter is a shareable URL. */
export function TutorSearchForm({ values, action = "/find-a-tutor", variant = "page", idPrefix = "f", fields = ["class", "subject", "curriculum", "area", "mode"], subjects = subjectOptions }: Props) {
  const has = (f: string) => (fields as string[]).includes(f);
  const hero = variant === "hero";
  return (
    <form action={action} method="get" role="search" aria-label="Search tutors"
      className={hero ? "rounded-2xl bg-white p-5 text-ink shadow-panel sm:p-6" : "rounded-2xl border border-line bg-white p-5 shadow-card"}>
      {hero && <p className="mb-4 font-serif text-xl font-semibold">Search tutors</p>}
      <div className={hero ? "grid gap-4 sm:grid-cols-2" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
        {has("class") && <Select id={`${idPrefix}-class`} name="class" label="Class" options={classOptions} value={values.class ?? ""} anyLabel="Any class" />}
        {has("subject") && <Select id={`${idPrefix}-subject`} name="subject" label="Subject" options={subjects} value={values.subject ?? ""} anyLabel="Any subject" />}
        {has("curriculum") && <Select id={`${idPrefix}-curriculum`} name="curriculum" label="Curriculum" options={curriculumOptions} value={values.curriculum ?? ""} anyLabel="Any curriculum" />}
        {has("area") && <Select id={`${idPrefix}-area`} name="area" label="Area in Lahore" options={areaOptions} value={values.area ?? ""} anyLabel="Anywhere in Lahore" />}
        {has("mode") && <Select id={`${idPrefix}-mode`} name="mode" label="Home or online" options={modeOptions} value={values.mode ?? ""} anyLabel="Home or online" />}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonClass("primary", hero ? "w-full sm:w-auto" : "")}>
          <Search size={18} aria-hidden="true" /> Search tutors
        </button>
        {!hero && <Link href={action} className="px-2 py-2 font-semibold text-brand hover:underline">Clear filters</Link>}
      </div>
    </form>
  );
}
