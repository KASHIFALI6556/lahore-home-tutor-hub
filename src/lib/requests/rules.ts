/**
 * Tuition-request rules: statuses and who may do what, validation, matching score and the
 * contact-information check. Pure TypeScript (no React, Next or Supabase) so `npm test` can run it.
 * The database enforces the same rules (supabase/migrations/..phase4..); this file gives people
 * clear messages before they submit, and turns the database's match facts into a score.
 */

// ------------------------------------------------------------------ statuses
export const REQUEST_STATUSES = ["submitted", "responses_received", "tutor_selected", "confirmed", "completed", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const isRequestStatus = (v: unknown): v is RequestStatus => typeof v === "string" && (REQUEST_STATUSES as readonly string[]).includes(v);

type Tone = "neutral" | "info" | "ok" | "warn" | "bad";
export const REQUEST_STATUS_INFO: Record<RequestStatus, { label: string; tone: Tone; message: string }> = {
  submitted: { label: "Open", tone: "info", message: "Your request is open. Suitable approved tutors can see it and respond. You can also invite tutors below." },
  responses_received: { label: "Tutors responded", tone: "ok", message: "One or more tutors are interested. Review them and select the one you prefer." },
  tutor_selected: { label: "Tutor selected", tone: "warn", message: "You selected a tutor. We are waiting for the tutor to confirm." },
  confirmed: { label: "Confirmed", tone: "ok", message: "You and the tutor both confirmed. Contact details are now shared with each other." },
  completed: { label: "Completed", tone: "neutral", message: "This arrangement is marked as completed." },
  cancelled: { label: "Cancelled", tone: "bad", message: "This request was cancelled." },
};

export type ParentAction = "invite" | "select" | "unselect" | "cancel" | "complete";
export type TeacherAction = "interested" | "withdraw" | "decline" | "confirm";

/** Request-level actions a parent may take in each status (invite and select are per-tutor). */
export const PARENT_REQUEST_ACTIONS: Record<RequestStatus, ParentAction[]> = {
  submitted: ["invite", "cancel"],
  responses_received: ["invite", "select", "cancel"],
  tutor_selected: ["unselect", "cancel"],
  confirmed: ["complete", "cancel"],
  completed: [],
  cancelled: [],
};
export const canParent = (status: RequestStatus, action: ParentAction) => PARENT_REQUEST_ACTIONS[status].includes(action);

export const isOpenStatus = (s: RequestStatus) => s === "submitted" || s === "responses_received";
export const isActiveStatus = (s: RequestStatus) => s === "submitted" || s === "responses_received" || s === "tutor_selected" || s === "confirmed";

export type ResponseStatus = "invited" | "interested" | "declined" | "withdrawn" | "selected" | "not_selected";
export const RESPONSE_LABEL: Record<ResponseStatus, string> = {
  invited: "Invited", interested: "Interested", declined: "Declined", withdrawn: "Withdrawn", selected: "Selected", not_selected: "Not selected",
};

/** What a tutor may do, given their own response status and the request status. */
export function teacherActions(my: ResponseStatus | null, request: RequestStatus): TeacherAction[] {
  if (my === null) return isOpenStatus(request) ? ["interested"] : [];
  if (my === "invited") return isOpenStatus(request) ? ["interested", "decline"] : [];
  if (my === "interested") return isOpenStatus(request) ? ["withdraw"] : [];
  if (my === "selected") return request === "tutor_selected" ? ["confirm", "withdraw"] : [];
  if (my === "withdrawn" || my === "declined") return isOpenStatus(request) ? ["interested"] : [];
  return [];
}

// ------------------------------------------------------------------ options (same ids as the teacher side and reference.ts)
type Opt = { id: string; label: string };
export const REQUEST_MODES: Opt[] = [
  { id: "home", label: "Home tuition" }, { id: "online", label: "Online tuition" }, { id: "either", label: "Either is fine" },
];
export const REQUEST_DAYS: Opt[] = [
  { id: "mon", label: "Mon" }, { id: "tue", label: "Tue" }, { id: "wed", label: "Wed" }, { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" }, { id: "sat", label: "Sat" }, { id: "sun", label: "Sun" },
];
export const REQUEST_TIMES: Opt[] = [
  { id: "morning", label: "Morning (before 12)" }, { id: "afternoon", label: "Afternoon (12 to 5)" }, { id: "evening", label: "Evening (after 5)" },
];
export const REQUEST_BASES: Opt[] = [
  { id: "per_hour", label: "per hour" }, { id: "per_class", label: "per class" }, { id: "per_month", label: "per month" },
];
export const CONTACT_METHODS: Opt[] = [
  { id: "phone", label: "Phone call" }, { id: "whatsapp", label: "WhatsApp" }, { id: "email", label: "Email" },
];
export const GENDER_PREFS: Opt[] = [
  { id: "", label: "No preference" }, { id: "female", label: "Female tutor" }, { id: "male", label: "Male tutor" },
];
export const labelIn = (list: Opt[], id: string | null | undefined) => list.find((o) => o.id === id)?.label ?? "";

// ------------------------------------------------------------------ keeping contact details out of free text
/** Best-effort: stops phone numbers, emails and links being typed into descriptions that tutors can read. */
export function looksLikeContactInfo(text: string): boolean {
  return /(@|https?:|www\.|wa\.me|t\.me)/i.test(text) || /(\+?92|0)[ -]?\d{2,3}[ -]?\d{7,8}/.test(text);
}
export const CONTACT_INFO_MESSAGE =
  "Please remove phone numbers, emails and links. Your contact details are shared only after you and the tutor both confirm.";

// ------------------------------------------------------------------ the request form
export type RequestDraft = {
  student: string; school: string; classId: string; curriculum: string; subjects: string[]; goals: string;
  mode: string; areas: string[]; address: string; days: string[]; times: string[];
  budgetMin: string; budgetMax: string; budgetBasis: string; gender: string; extra: string;
  parentName: string; phone: string; contactMethod: string;
};
export const emptyDraft = (prefill?: Partial<RequestDraft>): RequestDraft => ({
  student: "", school: "", classId: "", curriculum: "", subjects: [], goals: "", mode: "", areas: [], address: "", days: [], times: [],
  budgetMin: "", budgetMax: "", budgetBasis: "", gender: "", extra: "", parentName: "", phone: "", contactMethod: "", ...prefill,
});

/** Turns anything the browser sent into a well-formed draft (strings and arrays of strings only). */
export function coerceDraft(input: unknown): RequestDraft {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const text = (k: keyof RequestDraft) => (typeof o[k] === "string" ? (o[k] as string).slice(0, 2000) : "");
  const list = (k: keyof RequestDraft) => (Array.isArray(o[k]) ? (o[k] as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 30) : []);
  return {
    student: text("student"), school: text("school"), classId: text("classId"), curriculum: text("curriculum"), subjects: list("subjects"), goals: text("goals"),
    mode: text("mode"), areas: list("areas"), address: text("address"), days: list("days"), times: list("times"),
    budgetMin: text("budgetMin"), budgetMax: text("budgetMax"), budgetBasis: text("budgetBasis"), gender: text("gender"), extra: text("extra"),
    parentName: text("parentName"), phone: text("phone"), contactMethod: text("contactMethod"),
  };
}

export type Errors = Record<string, string>;
export type RefIds = { areas: readonly string[]; subjects: readonly string[]; classes: readonly string[]; curricula: readonly string[] };
export type ValidationContext = { ref: RefIds; normalizePhone: (v: string) => string | null };

export const STEP_LABELS = ["Student", "Requirements", "Your contact", "Review"] as const;
export const REQUEST_FIELD_STEP: Record<string, 1 | 2 | 3> = {
  student: 1, school: 1, classId: 1, curriculum: 1, subjects: 1, goals: 1,
  mode: 2, areas: 2, address: 2, days: 2, times: 2, budgetMin: 2, budgetMax: 2, budgetBasis: 2, gender: 2, extra: 2,
  parentName: 3, phone: 3, contactMethod: 3,
};

const clean = (v: string) => v.replace(/\s+/g, " ").trim();
const intOrNull = (v: string): number | null => (/^\d{1,9}$/.test(v.trim()) ? Number(v.trim()) : null);
const allIn = (list: readonly string[], values: string[]) => values.every((v) => list.includes(v));
const ids = (o: Opt[]) => o.map((x) => x.id);
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;

export function validateStep(step: 1 | 2 | 3, d: RequestDraft, ctx: ValidationContext): Errors {
  const e: Errors = {};
  if (step === 1) {
    const student = clean(d.student);
    if (student.length < 1 || student.length > 40 || !NAME.test(student)) e.student = "Enter a first name or nickname (letters only, up to 40 characters).";
    if (clean(d.school).length > 100) e.school = "Please keep this under 100 characters.";
    if (!ctx.ref.classes.includes(d.classId)) e.classId = "Choose your child’s class.";
    if (!ctx.ref.curricula.includes(d.curriculum)) e.curriculum = "Choose the curriculum or board.";
    if (d.subjects.length < 1 || d.subjects.length > 8 || !allIn(ctx.ref.subjects, d.subjects)) e.subjects = "Choose 1 to 8 subjects.";
    const goals = d.goals.trim();
    if (goals.length > 500) e.goals = "Please keep this under 500 characters.";
    else if (looksLikeContactInfo(goals)) e.goals = CONTACT_INFO_MESSAGE;
  }
  if (step === 2) {
    if (!ids(REQUEST_MODES).includes(d.mode)) e.mode = "Choose home tuition, online tuition or either.";
    const needsArea = d.mode !== "online";
    if (d.areas.length > 5 || !allIn(ctx.ref.areas, d.areas)) e.areas = "Choose up to 5 areas from the list.";
    else if (needsArea && d.mode && d.areas.length === 0) e.areas = "Choose at least one area for home tuition.";
    if (d.address.trim().length > 300) e.address = "Please keep this under 300 characters.";
    if (d.days.length < 1 || !allIn(ids(REQUEST_DAYS), d.days)) e.days = "Choose at least one day.";
    if (d.times.length < 1 || !allIn(ids(REQUEST_TIMES), d.times)) e.times = "Choose at least one time of day.";
    const max = intOrNull(d.budgetMax);
    if (max === null || max < 100 || max > 500000) e.budgetMax = "Enter your highest budget in PKR (100 to 500,000).";
    if (d.budgetMin.trim()) {
      const min = intOrNull(d.budgetMin);
      if (min === null || min < 100) e.budgetMin = "Enter a number of at least 100, or leave it empty.";
      else if (max !== null && min > max) e.budgetMin = "The lowest budget cannot be higher than the highest.";
    }
    if (!ids(REQUEST_BASES).includes(d.budgetBasis)) e.budgetBasis = "Choose how the budget is counted.";
    if (!ids(GENDER_PREFS).includes(d.gender)) e.gender = "Choose an option from the list.";
    const extra = d.extra.trim();
    if (extra.length > 500) e.extra = "Please keep this under 500 characters.";
    else if (looksLikeContactInfo(extra)) e.extra = CONTACT_INFO_MESSAGE;
  }
  if (step === 3) {
    const name = clean(d.parentName);
    if (name.length < 2 || name.length > 100 || !NAME.test(name)) e.parentName = "Enter the parent or guardian’s name.";
    if (!ctx.normalizePhone(d.phone)) e.phone = "Enter a Pakistani mobile number, for example 0300 1234567.";
    if (!ids(CONTACT_METHODS).includes(d.contactMethod)) e.contactMethod = "Choose how tutors should contact you.";
  }
  return e;
}

export function validateDraft(d: RequestDraft, ctx: ValidationContext): { ok: true; payload: Record<string, unknown> } | { ok: false; errors: Errors } {
  const errors: Errors = { ...validateStep(1, d, ctx), ...validateStep(2, d, ctx), ...validateStep(3, d, ctx) };
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    payload: {
      student: clean(d.student), school: clean(d.school), class: d.classId, curriculum: d.curriculum, subjects: d.subjects, goals: d.goals.trim(),
      mode: d.mode, areas: d.mode === "online" ? [] : d.areas, address: d.mode === "online" ? "" : d.address.trim(), days: d.days, times: d.times,
      budget_min: d.budgetMin.trim(), budget_max: d.budgetMax.trim(), budget_basis: d.budgetBasis, gender: d.gender, extra: d.extra.trim(),
      parent_name: clean(d.parentName), phone: ctx.normalizePhone(d.phone), contact_method: d.contactMethod,
    },
  };
}

// ------------------------------------------------------------------ matching: facts -> score -> explanation
/** Facts from the database function match_flags(). `null` means "does not apply / cannot compare". */
export type MatchFlags = {
  eligible: boolean | null; subjects_matched: number; subjects_total: number;
  area: boolean | null; budget: boolean | null; days: boolean | null; times: boolean | null;
};
export type MatchResult = { score: number; reasons: string[]; cautions: string[] };

/** Points add up to 100. Shown to parents on the page ("How matching works"). */
export const MATCH_WEIGHTS = { subjects: 30, classLevel: 10, curriculum: 10, mode: 10, area: 20, budget: 10, days: 5, times: 5 } as const;

/**
 * Deterministic and rule-based (no AI, no hidden factors). A tutor only reaches this point if the
 * database already found them eligible: approved, teaches at least one requested subject, the class,
 * the curriculum, a compatible mode, and any gender preference.
 */
export function scoreMatch(f: MatchFlags): MatchResult {
  const w = MATCH_WEIGHTS;
  const reasons: string[] = [];
  const cautions: string[] = [];
  const total = Math.max(1, f.subjects_total);
  const matched = Math.min(f.subjects_matched, total);
  let score = Math.round((w.subjects * matched) / total) + w.classLevel + w.curriculum + w.mode;
  reasons.push(matched === total ? `Teaches all ${total} subject${total === 1 ? "" : "s"} you need` : `Teaches ${matched} of your ${total} subjects`);
  if (matched < total) cautions.push("Does not teach every subject you listed");
  reasons.push("Teaches your child’s class", "Covers your curriculum or board", "Offers your preferred teaching mode");

  if (f.area === null) score += w.area; // online, or no home tuition: area does not apply
  else if (f.area) { score += w.area; reasons.push("Teaches in your preferred area"); }
  else cautions.push("Does not list your preferred area");

  if (f.budget === true) { score += w.budget; reasons.push("Fee is within your budget"); }
  else if (f.budget === false) cautions.push("Fee is above your budget");
  else { score += Math.round(w.budget / 2); cautions.push("Fee not listed or not comparable to your budget"); }

  if (f.days) { score += w.days; reasons.push("Available on your preferred days"); } else cautions.push("Not available on your preferred days");
  if (f.times) { score += w.times; reasons.push("Available at your preferred times"); } else cautions.push("Not available at your preferred times");

  return { score: Math.min(100, score), reasons, cautions };
}

export const rankMatches = <T extends { flags: MatchFlags; display_name: string | null }>(list: T[]) =>
  list
    .map((m) => ({ ...m, match: scoreMatch(m.flags) }))
    .sort((a, b) => b.match.score - a.match.score || (a.display_name ?? "").localeCompare(b.display_name ?? ""));

// ------------------------------------------------------------------ shapes returned by the database functions
export type MatchedTutor = {
  slug: string; display_name: string | null; avatar_path: string | null; experience_years: number | null; highest_qualification: string | null;
  fee_amount: number | null; fee_basis: string | null; response_status: ResponseStatus | null; flags: MatchFlags;
};
export type RequestResponse = {
  slug: string; display_name: string | null; avatar_path: string | null; experience_years: number | null; highest_qualification: string | null;
  fee_amount: number | null; fee_basis: string | null; status: ResponseStatus; initiated_by: "teacher" | "parent";
  message: string | null; updated_at: string; flags: MatchFlags;
};
export type Opportunity = {
  id: string; reference: string; class: string; curriculum: string; subjects: string[]; mode: string; areas: string[]; days: string[]; times: string[];
  budget_min: number | null; budget_max: number; budget_basis: string; goals: string | null; extra: string | null; created_at: string;
  status: RequestStatus; my_status: ResponseStatus | null; initiated_by: "teacher" | "parent" | null; selected_me: boolean | null; flags: MatchFlags;
};
export type ConfirmedContact =
  | { view: "parent"; tutor_name: string | null; tutor_phone: string | null }
  | { view: "tutor"; parent_name: string; phone: string; contact_method: string; address: string | null; student_name: string; school: string | null };
