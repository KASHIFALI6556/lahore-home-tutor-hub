/**
 * Teacher onboarding rules: statuses, options, completeness, validators and file checks.
 * Pure TypeScript (no React, Next or Supabase imports) so it can be unit tested with `npm test`.
 * The database enforces the same rules (supabase/migrations/..phase3b..); this file lets the
 * app show people what is missing BEFORE they press submit and give friendly error messages.
 */

// ------------------------------------------------------------------ statuses
export const VERIFICATION_STATUSES = [
  "draft", "submitted", "under_review", "approved", "rejected", "resubmission_required",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/** Statuses in which the teacher may change documents / qualifications. */
export const EDITABLE_STATUSES: readonly VerificationStatus[] = ["draft", "rejected", "resubmission_required"];
export const isEditableStatus = (s: VerificationStatus) => EDITABLE_STATUSES.includes(s);
export const isLockedStatus = (s: VerificationStatus) => s === "submitted" || s === "under_review";

export type StatusTone = "neutral" | "info" | "ok" | "warn" | "bad";
export const STATUS_INFO: Record<VerificationStatus, { label: string; tone: StatusTone; message: string }> = {
  draft: { label: "Draft", tone: "neutral", message: "Complete your profile before submitting." },
  submitted: { label: "Submitted", tone: "info", message: "Your application has been submitted. We will start reviewing it soon." },
  under_review: { label: "Under review", tone: "info", message: "Your documents are being reviewed." },
  approved: { label: "Approved", tone: "ok", message: "Your profile is approved and eligible for public listing." },
  rejected: { label: "Rejected", tone: "bad", message: "Review the feedback below, correct the relevant information and submit again." },
  resubmission_required: { label: "Changes requested", tone: "warn", message: "Update the requested information and submit again." },
};

export const isVerificationStatus = (v: unknown): v is VerificationStatus =>
  typeof v === "string" && (VERIFICATION_STATUSES as readonly string[]).includes(v);

// ------------------------------------------------------------------ steps and options
export const STEPS = [
  { n: 1, id: "personal", label: "Personal information" },
  { n: 2, id: "education", label: "Education" },
  { n: 3, id: "experience", label: "Experience" },
  { n: 4, id: "preferences", label: "Tuition preferences" },
  { n: 5, id: "documents", label: "Documents and submit" },
] as const;
export type StepNumber = 1 | 2 | 3 | 4 | 5;
export const parseStep = (v: unknown): StepNumber | null => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return n === 1 || n === 2 || n === 3 || n === 4 || n === 5 ? n : null;
};

type Opt = { id: string; label: string };
export const QUALIFICATION_LEVELS: Opt[] = [
  { id: "matric", label: "Matric" }, { id: "intermediate", label: "Intermediate (FSc / FA / A Level)" },
  { id: "bachelors", label: "Bachelor’s degree" }, { id: "masters", label: "Master’s degree" },
  { id: "mphil", label: "MPhil" }, { id: "phd", label: "PhD" },
  { id: "diploma", label: "Diploma" }, { id: "certificate", label: "Teaching certificate / short course" },
  { id: "other", label: "Other" },
];
/** "Highest qualification" cannot be a short certificate. */
export const HIGHEST_LEVELS: Opt[] = QUALIFICATION_LEVELS.filter((o) => o.id !== "certificate");
export const GENDERS: Opt[] = [
  { id: "female", label: "Female" }, { id: "male", label: "Male" }, { id: "prefer_not_to_say", label: "Prefer not to say" },
];
export const DAYS: Opt[] = [
  { id: "mon", label: "Mon" }, { id: "tue", label: "Tue" }, { id: "wed", label: "Wed" }, { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" }, { id: "sat", label: "Sat" }, { id: "sun", label: "Sun" },
];
export const TIMES: Opt[] = [
  { id: "morning", label: "Morning (before 12)" }, { id: "afternoon", label: "Afternoon (12 to 5)" }, { id: "evening", label: "Evening (after 5)" },
];
export const FEE_BASES: Opt[] = [
  { id: "per_hour", label: "per hour" }, { id: "per_class", label: "per class" }, { id: "per_month", label: "per month" },
];
export const labelFor = (options: Opt[], id: string | null | undefined) => options.find((o) => o.id === id)?.label ?? "";

// ------------------------------------------------------------------ documents and files
export type DocTypeId = "cnic_front" | "cnic_back" | "degree" | "teaching_certificate" | "experience_letter";
export const DOC_TYPES: { id: DocTypeId; label: string; required: boolean; max: number; help: string }[] = [
  { id: "cnic_front", label: "CNIC (front)", required: true, max: 1, help: "A clear photo or scan of the front of your CNIC. Used only to check your identity." },
  { id: "cnic_back", label: "CNIC (back)", required: true, max: 1, help: "A clear photo or scan of the back of your CNIC." },
  { id: "degree", label: "Degree or education certificate", required: true, max: 5, help: "Your highest degree or certificate. You can add more than one." },
  { id: "teaching_certificate", label: "Teaching certificate", required: false, max: 3, help: "Optional. Helps your application if you have one." },
  { id: "experience_letter", label: "Experience letter", required: false, max: 3, help: "Optional. A letter from a school, academy or employer." },
];
export const isDocType = (v: unknown): v is DocTypeId => DOC_TYPES.some((d) => d.id === v);

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const DOC_MAX_BYTES = 5 * 1024 * 1024;
export const AVATAR_MIME: readonly string[] = ["image/jpeg", "image/png", "image/webp"];
export const DOC_MIME: readonly string[] = [...AVATAR_MIME, "application/pdf"];
export const EXT_FOR_MIME: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

export const AVATAR_BUCKET = "teacher-avatars";
export const DOC_BUCKET = "teacher-verification-documents";

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Checks name/size/type the browser reports. The real limits are also enforced by Supabase Storage. */
export function validateFileMeta(f: { name: string; size: number; type: string }, kind: "avatar" | "document"): string | null {
  const max = kind === "avatar" ? AVATAR_MAX_BYTES : DOC_MAX_BYTES;
  const allowed = kind === "avatar" ? AVATAR_MIME : DOC_MIME;
  if (!f.size) return "This file is empty. Please choose another file.";
  if (f.size > max) return `This file is ${formatBytes(f.size)}. The limit is ${formatBytes(max)}. Please choose a smaller file.`;
  if (!allowed.includes(f.type)) return kind === "avatar" ? "Please use a JPG, PNG or WebP image." : "Please use a PDF, JPG, PNG or WebP file.";
  return null;
}

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...Array.from(b.slice(from, to)));

/** Looks at the first bytes of a file to find its real type (a renamed .exe will not match). */
export function sniffMime(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (b.length >= 5 && ascii(b, 0, 5) === "%PDF-") return "application/pdf";
  return null;
}
export function validateFileContent(declared: string, head: Uint8Array): string | null {
  const real = sniffMime(head);
  return real && real === declared ? null : "This file’s content does not match its type. Please choose a real image or PDF.";
}

/** Display name only. Never used to build a storage path. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 150);
  return cleaned || "file";
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const isUuid = (v: unknown): v is string => typeof v === "string" && new RegExp(`^${UUID}$`).test(v);
export const avatarPath = (uid: string, mime: string, uuid: string) => `${uid}/${uuid}.${EXT_FOR_MIME[mime]}`;
export const docPath = (uid: string, type: DocTypeId, mime: string, uuid: string) => `${uid}/${type}/${uuid}.${EXT_FOR_MIME[mime]}`;
export const isOwnAvatarPath = (uid: string, p: unknown): p is string =>
  typeof p === "string" && p.startsWith(`${uid}/`) && new RegExp(`^${UUID}/[a-z0-9-]{8,64}\\.(jpg|png|webp)$`).test(p);
export const isOwnDocPath = (uid: string, type: string, p: unknown): p is string =>
  typeof p === "string" && p.startsWith(`${uid}/${type}/`) && new RegExp(`^${UUID}/(cnic_front|cnic_back|degree|teaching_certificate|experience_letter)/[a-z0-9-]{8,64}\\.(jpg|png|webp|pdf)$`).test(p);

// ------------------------------------------------------------------ records
export type TeacherRecord = {
  id: string; slug: string; verification_status: VerificationStatus;
  display_name: string | null; bio: string | null; experience_years: number | null;
  subjects: string[]; classes: string[]; curricula: string[]; modes: string[]; area: string | null;
  city: string; gender: string | null; avatar_path: string | null; highest_qualification: string | null;
  teaching_areas: string[]; teaching_approach: string | null; experience_description: string | null;
  available_days: string[]; available_times: string[]; fee_amount: number | null; fee_basis: string | null;
  show_fee: boolean; max_travel_km: number | null;
  rejection_reason: string | null; submitted_at: string | null; reviewed_at: string | null;
};
export type QualificationRecord = { id: string; level: string; title: string; institution: string; field_of_study: string | null; graduation_year: number | null };
export type DocumentRecord = { id: string; doc_type: string; original_name: string; mime_type: string; size_bytes: number; storage_path: string; created_at: string };
export type PersonRecord = { full_name: string | null; phone: string | null; email: string | null };
export type EventRecord = { id: number; from_status: VerificationStatus | null; to_status: VerificationStatus; note: string | null; created_at: string };
export type Snapshot = { person: PersonRecord; teacher: TeacherRecord; qualifications: QualificationRecord[]; documents: DocumentRecord[] };

// ------------------------------------------------------------------ completeness
const BIO_MIN = 50;
export const BIO_MAX = 600;
const has = (v: string | null | undefined) => Boolean(v && v.trim());
const countDocs = (s: Snapshot, t: DocTypeId) => s.documents.filter((d) => d.doc_type === t).length;

type Check = { step: StepNumber; message: string; ok: (s: Snapshot) => boolean; /** Omit when always applicable. */ applies?: (s: Snapshot) => boolean };
/** Keep in the same order and wording as public.teacher_submission_problems() in the database. */
export const CHECKS: Check[] = [
  { step: 1, message: "Add your full name.", ok: (s) => has(s.person.full_name) },
  { step: 1, message: "Add your mobile number.", ok: (s) => has(s.person.phone) },
  { step: 1, message: "Add the name to show on your public profile.", ok: (s) => has(s.teacher.display_name) },
  { step: 1, message: "Upload a profile photo.", ok: (s) => has(s.teacher.avatar_path) },
  { step: 1, message: "Choose your main area in Lahore.", ok: (s) => has(s.teacher.area) },
  { step: 1, message: "Write a short introduction (at least 50 characters).", ok: (s) => (s.teacher.bio ?? "").trim().length >= BIO_MIN },
  { step: 2, message: "Choose your highest qualification.", ok: (s) => has(s.teacher.highest_qualification) },
  { step: 2, message: "Add at least one qualification.", ok: (s) => s.qualifications.length > 0 },
  { step: 3, message: "Enter your total teaching experience.", ok: (s) => s.teacher.experience_years !== null },
  { step: 3, message: "Choose at least one subject.", ok: (s) => s.teacher.subjects.length > 0 },
  { step: 3, message: "Choose at least one class.", ok: (s) => s.teacher.classes.length > 0 },
  { step: 3, message: "Choose at least one curriculum or board.", ok: (s) => s.teacher.curricula.length > 0 },
  { step: 4, message: "Choose home tuition, online tuition or both.", ok: (s) => s.teacher.modes.length > 0 },
  { step: 4, message: "Choose at least one area where you can teach at home.", applies: (s) => s.teacher.modes.includes("home"), ok: (s) => s.teacher.teaching_areas.length > 0 },
  { step: 4, message: "Choose at least one day you are available.", ok: (s) => s.teacher.available_days.length > 0 },
  { step: 4, message: "Choose at least one time of day.", ok: (s) => s.teacher.available_times.length > 0 },
  { step: 4, message: "Enter your expected fee and how it is charged.", ok: (s) => s.teacher.fee_amount !== null && has(s.teacher.fee_basis) },
  { step: 5, message: "Upload the front of your CNIC.", ok: (s) => countDocs(s, "cnic_front") > 0 },
  { step: 5, message: "Upload the back of your CNIC.", ok: (s) => countDocs(s, "cnic_back") > 0 },
  { step: 5, message: "Upload at least one degree or education certificate.", ok: (s) => countDocs(s, "degree") > 0 },
];

const applicable = (s: Snapshot) => CHECKS.filter((c) => !c.applies || c.applies(s));
export const submissionProblems = (s: Snapshot): string[] => applicable(s).filter((c) => !c.ok(s)).map((c) => c.message);
export const completionPercent = (s: Snapshot): number => {
  const list = applicable(s);
  return Math.round((list.filter((c) => c.ok(s)).length / list.length) * 100);
};
export const stepProgress = (s: Snapshot) =>
  STEPS.map((st) => {
    const problems = applicable(s).filter((c) => c.step === st.n && !c.ok(s)).map((c) => c.message);
    return { ...st, done: problems.length === 0, problems };
  });
export const firstIncompleteStep = (s: Snapshot): StepNumber => (stepProgress(s).find((p) => !p.done)?.n ?? 5) as StepNumber;

// ------------------------------------------------------------------ form reading and validators
export type Raw = FormData | Record<string, unknown>;
export type Errors = Record<string, string>;
export type Result<T> = { ok: true; data: T } | { ok: false; errors: Errors };
export type RefIds = { areas: readonly string[]; subjects: readonly string[]; classes: readonly string[]; curricula: readonly string[] };

export const readField = (f: Raw, k: string): string => String(f instanceof FormData ? (f.get(k) ?? "") : (f[k] ?? ""));
export const readList = (f: Raw, k: string): string[] => {
  const v = f instanceof FormData ? f.getAll(k) : (f as Record<string, unknown>)[k];
  const arr = Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v];
  return Array.from(new Set(arr.map((x) => String(x))));
};
/** Values to send back to the form after an error (lists are joined with commas). */
export const echoValues = (f: Raw, scalars: string[], lists: string[]): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const k of scalars) out[k] = readField(f, k);
  for (const k of lists) out[k] = readList(f, k).join(",");
  return out;
};

const clean = (v: string) => v.replace(/\s+/g, " ").trim();
const intOrNull = (v: string): number | null => (/^\d{1,9}$/.test(v.trim()) ? Number(v.trim()) : null);
const inList = (list: readonly string[], v: string) => list.includes(v);
const allIn = (list: readonly string[], values: string[]) => values.every((v) => inList(list, v));
const ids = (o: Opt[]) => o.map((x) => x.id);
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]+$/u;

export type PersonalData = { fullName: string; phone: string; displayName: string; area: string; gender: string | null; bio: string };
export function validatePersonal(f: Raw, ctx: { areaIds: readonly string[]; normalizePhone: (v: string) => string | null }): Result<PersonalData> {
  const e: Errors = {};
  const fullName = clean(readField(f, "fullName"));
  if (fullName.length < 2 || fullName.length > 100 || !NAME.test(fullName)) e.fullName = "Enter your full name (letters only, at least 2 characters).";
  const displayName = clean(readField(f, "displayName"));
  if (displayName.length < 2 || displayName.length > 60 || !NAME.test(displayName)) e.displayName = "Enter the name to show publicly (letters only, 2 to 60 characters).";
  const phone = ctx.normalizePhone(readField(f, "phone"));
  if (!phone) e.phone = "Enter a Pakistani mobile number, for example 0300 1234567.";
  const area = readField(f, "area").trim();
  if (!inList(ctx.areaIds, area)) e.area = "Choose your main area from the list.";
  const genderRaw = readField(f, "gender").trim();
  if (genderRaw && !inList(ids(GENDERS), genderRaw)) e.gender = "Choose an option from the list.";
  const bio = readField(f, "bio").trim();
  if (bio.length < BIO_MIN) e.bio = `Write at least ${BIO_MIN} characters so parents know who you are.`;
  else if (bio.length > BIO_MAX) e.bio = `Please keep this under ${BIO_MAX} characters.`;
  if (Object.keys(e).length || !phone) return { ok: false, errors: e };
  return { ok: true, data: { fullName, phone, displayName, area, gender: genderRaw || null, bio } };
}

export function validateHighest(f: Raw): Result<{ highest: string }> {
  const highest = readField(f, "highest").trim();
  return inList(ids(HIGHEST_LEVELS), highest) ? { ok: true, data: { highest } } : { ok: false, errors: { highest: "Choose your highest qualification." } };
}

export type QualificationData = { level: string; title: string; institution: string; field: string | null; year: number | null };
export function validateQualification(f: Raw, ctx: { currentYear: number }): Result<QualificationData> {
  const e: Errors = {};
  const level = readField(f, "level").trim();
  if (!inList(ids(QUALIFICATION_LEVELS), level)) e.level = "Choose the type of qualification.";
  const title = clean(readField(f, "title"));
  if (title.length < 2 || title.length > 120) e.title = "Enter the degree or certificate title (2 to 120 characters).";
  const institution = clean(readField(f, "institution"));
  if (institution.length < 2 || institution.length > 120) e.institution = "Enter the institution name (2 to 120 characters).";
  const field = clean(readField(f, "field"));
  if (field.length > 120) e.field = "Please keep this under 120 characters.";
  const yearRaw = readField(f, "year").trim();
  let year: number | null = null;
  if (yearRaw) {
    year = intOrNull(yearRaw);
    if (year === null || year < 1960 || year > ctx.currentYear + 6) e.year = `Enter a year between 1960 and ${ctx.currentYear + 6}.`;
  }
  if (Object.keys(e).length) return { ok: false, errors: e };
  return { ok: true, data: { level, title, institution, field: field || null, year } };
}

export type ExperienceData = { years: number; subjects: string[]; classes: string[]; curricula: string[]; approach: string | null; description: string | null };
export function validateExperience(f: Raw, ref: RefIds): Result<ExperienceData> {
  const e: Errors = {};
  const years = intOrNull(readField(f, "years"));
  if (years === null || years > 60) e.years = "Enter your total teaching experience in years (0 to 60).";
  const subjects = readList(f, "subjects");
  if (subjects.length < 1 || subjects.length > 25 || !allIn(ref.subjects, subjects)) e.subjects = "Choose at least one subject from the list.";
  const classes = readList(f, "classes");
  if (classes.length < 1 || classes.length > 20 || !allIn(ref.classes, classes)) e.classes = "Choose at least one class from the list.";
  const curricula = readList(f, "curricula");
  if (curricula.length < 1 || curricula.length > 10 || !allIn(ref.curricula, curricula)) e.curricula = "Choose at least one curriculum or board.";
  const approach = readField(f, "approach").trim();
  if (approach.length > 800) e.approach = "Please keep this under 800 characters.";
  const description = readField(f, "description").trim();
  if (description.length > 1000) e.description = "Please keep this under 1,000 characters.";
  if (Object.keys(e).length || years === null) return { ok: false, errors: e };
  return { ok: true, data: { years, subjects, classes, curricula, approach: approach || null, description: description || null } };
}

export type PreferencesData = {
  modes: string[]; teachingAreas: string[]; days: string[]; times: string[];
  feeAmount: number; feeBasis: string; showFee: boolean; maxTravelKm: number | null;
};
export function validatePreferences(f: Raw, ref: Pick<RefIds, "areas">): Result<PreferencesData> {
  const e: Errors = {};
  const modes = readList(f, "modes");
  if (modes.length < 1 || !allIn(["home", "online"], modes)) e.modes = "Choose home tuition, online tuition or both.";
  const wantsHome = modes.includes("home");
  const teachingAreas = readList(f, "teachingAreas");
  if (teachingAreas.length > 20 || !allIn(ref.areas, teachingAreas)) e.teachingAreas = "Choose areas from the list.";
  else if (wantsHome && teachingAreas.length === 0) e.teachingAreas = "Choose at least one area where you can teach at home.";
  const days = readList(f, "days");
  if (days.length < 1 || !allIn(ids(DAYS), days)) e.days = "Choose at least one day.";
  const times = readList(f, "times");
  if (times.length < 1 || !allIn(ids(TIMES), times)) e.times = "Choose at least one time of day.";
  const feeAmount = intOrNull(readField(f, "feeAmount"));
  if (feeAmount === null || feeAmount < 100 || feeAmount > 500000) e.feeAmount = "Enter your fee in PKR (between 100 and 500,000).";
  const feeBasis = readField(f, "feeBasis").trim();
  if (!inList(ids(FEE_BASES), feeBasis)) e.feeBasis = "Choose how the fee is charged.";
  const travelRaw = readField(f, "maxTravelKm").trim();
  let maxTravelKm: number | null = null;
  if (wantsHome && travelRaw) {
    maxTravelKm = intOrNull(travelRaw);
    if (maxTravelKm === null || maxTravelKm < 1 || maxTravelKm > 50) e.maxTravelKm = "Enter a distance between 1 and 50 km, or leave it empty.";
  }
  if (Object.keys(e).length || feeAmount === null) return { ok: false, errors: e };
  return { ok: true, data: { modes, teachingAreas, days, times, feeAmount, feeBasis, showFee: readField(f, "showFee") === "on", maxTravelKm } };
}

export type DocumentRegistration = { docType: DocTypeId; path: string; name: string; mime: string; size: number };
export function validateDocumentRegistration(input: { docType: unknown; path: unknown; name: unknown; mime: unknown; size: unknown }, uid: string): Result<DocumentRegistration> {
  const bad = (msg: string): Result<DocumentRegistration> => ({ ok: false, errors: { file: msg } });
  if (!isDocType(input.docType)) return bad("Unknown document type.");
  const mime = String(input.mime ?? "");
  if (!DOC_MIME.includes(mime)) return bad("Please use a PDF, JPG, PNG or WebP file.");
  const path = input.path;
  if (!isOwnDocPath(uid, input.docType, path) || !path.endsWith(`.${EXT_FOR_MIME[mime]}`)) return bad("The uploaded file location is not valid.");
  const size = Number(input.size);
  if (!Number.isInteger(size) || size < 1 || size > DOC_MAX_BYTES) return bad(`Files must be ${formatBytes(DOC_MAX_BYTES)} or smaller.`);
  return { ok: true, data: { docType: input.docType, path, name: cleanFileName(String(input.name ?? "")), mime, size } };
}

export type ReviewAction = "start_review" | "approve" | "reject" | "request_resubmission";
export const REVIEW_ACTIONS: ReviewAction[] = ["start_review", "approve", "reject", "request_resubmission"];
export function validateReview(f: Raw): Result<{ teacherId: string; action: ReviewAction; note: string | null }> {
  const e: Errors = {};
  const teacherId = readField(f, "teacherId");
  if (!isUuid(teacherId)) e.teacherId = "Invalid teacher.";
  const action = readField(f, "action") as ReviewAction;
  if (!REVIEW_ACTIONS.includes(action)) e.action = "Choose an action.";
  const note = readField(f, "note").trim();
  if (note.length > 500) e.note = "Please keep the note under 500 characters.";
  else if ((action === "reject" || action === "request_resubmission") && note.length < 10) e.note = "Please write at least 10 characters so the teacher knows what to fix.";
  if (Object.keys(e).length) return { ok: false, errors: e };
  return { ok: true, data: { teacherId, action, note: note || null } };
}
