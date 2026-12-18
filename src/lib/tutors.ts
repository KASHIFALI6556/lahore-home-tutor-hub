import { cache } from "react";
import { areaOptions, classOptions, curriculumOptions, modeOptions, pick, subjectOptions, type Mode } from "./reference";
import { site } from "./site";
import { createPublicClient } from "./supabase/public";
import { publicAvatarUrl } from "./supabase/storage";

/**
 * PUBLIC tutor shape. It deliberately has no CNIC, phone, address or documents.
 * Real tutors come from the `public_tutor_profiles` database view, which only contains
 * admin-approved teachers and only these safe columns. Pages only call
 * getTutors / getTutorBySlug.
 */
export type Tutor = {
  slug: string;
  displayName: string;
  /** "demo" = sample layout only. "verified" is reserved for admin-approved real tutors. */
  status: "demo" | "verified";
  subjects: string[];
  classes: string[];
  curricula: string[];
  area: string;
  modes: Mode[];
  experienceYears: number;
  bio: string;
  // The fields below exist only for real, approved tutors (the public view never contains private data).
  avatarUrl?: string;
  highestQualification?: string;
  qualifications?: PublicQualification[];
  teachingAreas?: string[];
  teachingApproach?: string;
  experienceDescription?: string;
  /** Present only when the teacher chose to show their fee. */
  fee?: { amount: number; basis: string };
};

export type PublicQualification = { level: string; title: string; institution: string; field: string; year: number | null };

const demoBio =
  "This is a demo profile that shows how a real tutor profile will look. It is not a real teacher, and nothing on it describes a real person’s qualifications or experience.";

export const demoTutors: Tutor[] = [
  { slug: "demo-a", displayName: "Demo Tutor A", status: "demo", subjects: ["mathematics", "additional-mathematics", "physics"], classes: ["class-9", "class-10", "o-level"], curricula: ["o-level", "igcse"], area: "johar-town", modes: ["home", "online"], experienceYears: 6, bio: demoBio },
  { slug: "demo-b", displayName: "Demo Tutor B", status: "demo", subjects: ["chemistry", "biology"], classes: ["class-11", "class-12"], curricula: ["punjab-board", "federal-board"], area: "gulberg", modes: ["home"], experienceYears: 8, bio: demoBio },
  { slug: "demo-c", displayName: "Demo Tutor C", status: "demo", subjects: ["english", "urdu", "islamiat"], classes: ["class-1", "class-2", "class-3", "class-4", "class-5", "class-6", "class-7", "class-8"], curricula: ["punjab-board", "school"], area: "dha", modes: ["home", "online"], experienceYears: 4, bio: demoBio },
  { slug: "demo-d", displayName: "Demo Tutor D", status: "demo", subjects: ["mathematics", "further-mathematics", "physics"], classes: ["a-level"], curricula: ["a-level"], area: "model-town", modes: ["online"], experienceYears: 7, bio: demoBio },
  { slug: "demo-e", displayName: "Demo Tutor E", status: "demo", subjects: ["computer-science", "mathematics"], classes: ["class-9", "class-10", "o-level"], curricula: ["igcse", "o-level"], area: "bahria-town", modes: ["online", "home"], experienceYears: 5, bio: demoBio },
  { slug: "demo-f", displayName: "Demo Tutor F", status: "demo", subjects: ["accounting", "business-studies", "economics"], classes: ["class-11", "class-12", "o-level", "a-level"], curricula: ["a-level", "o-level", "federal-board"], area: "wapda-town", modes: ["home", "online"], experienceYears: 9, bio: demoBio },
  { slug: "demo-g", displayName: "Demo Tutor G", status: "demo", subjects: ["mathematics", "general-science", "social-studies"], classes: ["class-4", "class-5", "class-6", "class-7", "class-8"], curricula: ["school", "punjab-board"], area: "faisal-town", modes: ["home"], experienceYears: 3, bio: demoBio },
];

const SAFE_COLUMNS =
  "slug, display_name, bio, experience_years, subjects, classes, curricula, modes, area, avatar_path, highest_qualification, " +
  "teaching_areas, teaching_approach, experience_description, fee_amount, fee_basis, qualifications";

type PublicRow = {
  slug: string; display_name: string | null; bio: string | null; experience_years: number | null;
  subjects: string[] | null; classes: string[] | null; curricula: string[] | null; modes: string[] | null; area: string | null;
  avatar_path: string | null; highest_qualification: string | null; teaching_areas: string[] | null;
  teaching_approach: string | null; experience_description: string | null;
  fee_amount: number | null; fee_basis: string | null; qualifications: unknown;
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** The database sends qualifications as JSON. Keep only well-formed entries. */
function parseQualifications(raw: unknown): PublicQualification[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((q): PublicQualification[] => {
    if (!q || typeof q !== "object") return [];
    const o = q as Record<string, unknown>;
    const title = text(o.title, 120);
    const institution = text(o.institution, 120);
    if (!title || !institution) return [];
    return [{ level: text(o.level, 20), title, institution, field: text(o.field, 120), year: typeof o.year === "number" ? o.year : null }];
  });
}

const rowToTutor = (r: PublicRow): Tutor => ({
  slug: r.slug,
  displayName: r.display_name ?? "Tutor",
  status: "verified",
  subjects: r.subjects ?? [],
  classes: r.classes ?? [],
  curricula: r.curricula ?? [],
  area: r.area ?? "",
  modes: (r.modes ?? []).filter((m): m is Mode => m === "home" || m === "online"),
  experienceYears: r.experience_years ?? 0,
  bio: r.bio ?? "",
  avatarUrl: publicAvatarUrl(r.avatar_path),
  highestQualification: r.highest_qualification ?? undefined,
  qualifications: parseQualifications(r.qualifications),
  teachingAreas: r.teaching_areas ?? [],
  teachingApproach: r.teaching_approach ?? undefined,
  experienceDescription: r.experience_description ?? undefined,
  fee: r.fee_amount !== null && r.fee_basis ? { amount: r.fee_amount, basis: r.fee_basis } : undefined,
});

/** Approved tutors from the database. Returns [] if Supabase is not configured or the query fails. */
async function getVerifiedTutors(): Promise<Tutor[]> {
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("public_tutor_profiles").select(SAFE_COLUMNS).order("display_name").limit(500);
  if (error) {
    console.error("[tutors] could not load public_tutor_profiles:", error.message);
    return [];
  }
  return ((data ?? []) as unknown as PublicRow[]).map(rowToTutor);
}

/**
 * What the listing pages show:
 *  - approved tutors from the database, when there are any;
 *  - otherwise the labelled demo profiles, but only while NEXT_PUBLIC_PREVIEW_MODE is on.
 * Demo profiles are never mixed in with real ones.
 */
export const getTutors = cache(async (): Promise<Tutor[]> => {
  const verified = await getVerifiedTutors();
  if (verified.length > 0) return verified;
  return site.previewMode ? demoTutors : [];
});

export async function getTutorBySlug(slug: string): Promise<Tutor | undefined> {
  if (/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) {
    const supabase = createPublicClient();
    if (supabase) {
      const { data, error } = await supabase.from("public_tutor_profiles").select(SAFE_COLUMNS).eq("slug", slug).maybeSingle();
      if (error) console.error("[tutors] could not load tutor:", error.message);
      if (data) return rowToTutor(data as unknown as PublicRow);
    }
  }
  return site.previewMode ? demoTutors.find((t) => t.slug === slug) : undefined;
}

export type TutorFilters = { class?: string; subject?: string; curriculum?: string; area?: string; mode?: string };
type Raw = Record<string, string | string[] | undefined>;

/** Reads filters from URL params, ignoring anything that is not a known option. */
export function parseFilters(raw: Raw): Required<TutorFilters> {
  return {
    class: pick(classOptions, raw.class),
    subject: pick(subjectOptions, raw.subject),
    curriculum: pick(curriculumOptions, raw.curriculum),
    area: pick(areaOptions, raw.area),
    mode: pick(modeOptions, raw.mode),
  };
}

/** Every filter that is set must match (AND). Empty filters are ignored. */
export function searchTutors(f: TutorFilters, pool: Tutor[]): Tutor[] {
  return pool.filter(
    (t) =>
      (!f.class || t.classes.includes(f.class)) &&
      (!f.subject || t.subjects.includes(f.subject)) &&
      (!f.curriculum || t.curricula.includes(f.curriculum)) &&
      (!f.area || t.area === f.area || (t.teachingAreas ?? []).includes(f.area)) &&
      (!f.mode || t.modes.includes(f.mode as Mode)),
  );
}
