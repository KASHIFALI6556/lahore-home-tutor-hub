import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePkMobile } from "../auth/validation.ts";
import { DAYS, FEE_BASES, TIMES } from "../teacher/rules.ts";
import { areaOptions, classOptions, curriculumOptions, subjectOptions } from "../reference.ts";
import {
  CONTACT_METHODS, MATCH_WEIGHTS, PARENT_REQUEST_ACTIONS, REQUEST_BASES, REQUEST_DAYS, REQUEST_STATUSES, REQUEST_TIMES,
  canParent, coerceDraft, emptyDraft, looksLikeContactInfo, rankMatches, scoreMatch, teacherActions, validateDraft, validateStep,
  type MatchFlags, type RequestDraft, type RequestStatus,
} from "./rules.ts";

const ref = {
  areas: areaOptions.map((o) => o.id), subjects: subjectOptions.map((o) => o.id),
  classes: classOptions.map((o) => o.id), curricula: curriculumOptions.map((o) => o.id),
};
const ctx = { ref, normalizePhone: normalizePkMobile };

const good = (): RequestDraft => emptyDraft({
  student: "Ali", school: "Lahore Grammar", classId: "class-9", curriculum: "punjab-board", subjects: ["mathematics", "physics"],
  goals: "Needs help with algebra and numericals.", mode: "home", areas: ["johar-town"], address: "", days: ["mon", "wed"], times: ["evening"],
  budgetMin: "1000", budgetMax: "2000", budgetBasis: "per_hour", gender: "", extra: "", parentName: "Ayesha Khan", phone: "0300-1234567", contactMethod: "whatsapp",
});

test("request lists use the same ids as the teacher side (so matching compares like with like)", () => {
  assert.deepEqual(REQUEST_DAYS.map((o) => o.id), DAYS.map((o) => o.id));
  assert.deepEqual(REQUEST_TIMES.map((o) => o.id), TIMES.map((o) => o.id));
  assert.deepEqual(REQUEST_BASES.map((o) => o.id), FEE_BASES.map((o) => o.id));
});

test("a complete request validates and produces the database payload", () => {
  const r = validateDraft(good(), ctx);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.payload.phone, "+923001234567");
    assert.equal(r.payload.class, "class-9");
    assert.deepEqual(r.payload.areas, ["johar-town"]);
    assert.equal(r.payload.budget_max, "2000");
  }
});

test("online requests ignore areas and address", () => {
  const d = { ...good(), mode: "online", areas: [], address: "House 5, Street 2" };
  assert.equal(validateStep(2, d, ctx).areas, undefined);
  const r = validateDraft(d, ctx);
  assert.equal(r.ok, true);
  if (r.ok) { assert.deepEqual(r.payload.areas, []); assert.equal(r.payload.address, ""); }
});

test("home and either requests need an area", () => {
  for (const mode of ["home", "either"]) assert.ok(validateStep(2, { ...good(), mode, areas: [] }, ctx).areas);
});

test("step 1 validation", () => {
  assert.deepEqual(validateStep(1, good(), ctx), {});
  for (const patch of [{ student: "" }, { student: "A".repeat(41) }, { student: "Ali 123" }, { classId: "class-99" }, { curriculum: "x" },
    { subjects: [] }, { subjects: ["alchemy"] }, { subjects: Array(9).fill("physics") }, { goals: "a".repeat(501) }]) {
    assert.ok(Object.keys(validateStep(1, { ...good(), ...patch }, ctx)).length > 0, JSON.stringify(patch));
  }
});

test("step 2 validation: days, times, budget, gender", () => {
  assert.deepEqual(validateStep(2, good(), ctx), {});
  for (const patch of [{ mode: "" }, { mode: "teleport" }, { days: [] }, { days: ["xyz"] }, { times: [] }, { budgetMax: "" }, { budgetMax: "50" }, { budgetMax: "9999999" },
    { budgetMin: "3000" }, { budgetMin: "5" }, { budgetBasis: "" }, { gender: "other" }, { areas: Array(6).fill("dha") }]) {
    assert.ok(Object.keys(validateStep(2, { ...good(), ...patch }, ctx)).length > 0, JSON.stringify(patch));
  }
  assert.deepEqual(validateStep(2, { ...good(), budgetMin: "" }, ctx), {});
  assert.deepEqual(validateStep(2, { ...good(), gender: "female" }, ctx), {});
});

test("step 3 validation: contact", () => {
  assert.deepEqual(validateStep(3, good(), ctx), {});
  for (const patch of [{ parentName: "" }, { phone: "123" }, { phone: "0421234567" }, { contactMethod: "" }, { contactMethod: "pigeon" }]) {
    assert.ok(Object.keys(validateStep(3, { ...good(), ...patch }, ctx)).length > 0, JSON.stringify(patch));
  }
});

test("phone numbers, emails and links are kept out of descriptions", () => {
  for (const t of ["call me on 0300 1234567", "0300-1234567", "+92 300 1234567", "03001234567", "mail ali@example.com", "see https://x.com", "www.site.pk", "wa.me/923001234567"]) {
    assert.equal(looksLikeContactInfo(t), true, t);
  }
  for (const t of ["Needs help with algebra in Class 9", "Budget 5000 - 8000 per month", "Rs 10000 to 15000", "Exams start in March 2026", "Twice a week, 2 hours"]) {
    assert.equal(looksLikeContactInfo(t), false, t);
  }
  assert.ok(validateStep(1, { ...good(), goals: "call 0300 1234567" }, ctx).goals);
  assert.ok(validateStep(2, { ...good(), extra: "email me ali@example.com" }, ctx).extra);
});

test("contact methods list", () => {
  assert.deepEqual(CONTACT_METHODS.map((o) => o.id), ["phone", "whatsapp", "email"]);
});

test("status rules: parents can only do what the status allows", () => {
  assert.deepEqual([...REQUEST_STATUSES], ["submitted", "responses_received", "tutor_selected", "confirmed", "completed", "cancelled"]);
  assert.equal(canParent("submitted", "select"), false, "cannot select before a tutor shows interest");
  assert.equal(canParent("responses_received", "select"), true);
  assert.equal(canParent("tutor_selected", "complete"), false, "cannot complete before confirmation");
  assert.equal(canParent("confirmed", "complete"), true);
  for (const s of ["completed", "cancelled"] as RequestStatus[]) assert.deepEqual(PARENT_REQUEST_ACTIONS[s], []);
  assert.equal(canParent("completed", "cancel"), false);
});

test("status rules: tutors", () => {
  assert.deepEqual(teacherActions(null, "submitted"), ["interested"]);
  assert.deepEqual(teacherActions(null, "cancelled"), []);
  assert.deepEqual(teacherActions("invited", "responses_received"), ["interested", "decline"]);
  assert.deepEqual(teacherActions("interested", "responses_received"), ["withdraw"]);
  assert.deepEqual(teacherActions("interested", "tutor_selected"), [], "no changes once the parent chose someone");
  assert.deepEqual(teacherActions("selected", "tutor_selected"), ["confirm", "withdraw"]);
  assert.deepEqual(teacherActions("selected", "confirmed"), []);
  assert.deepEqual(teacherActions("not_selected", "submitted"), []);
  assert.deepEqual(teacherActions("withdrawn", "submitted"), ["interested"]);
  // Interest alone can never confirm: only a selected tutor is offered "confirm".
  for (const my of ["interested", "invited", "withdrawn", "declined", "not_selected", null] as const) {
    for (const s of REQUEST_STATUSES) assert.equal(teacherActions(my, s).includes("confirm"), false, `${my}/${s}`);
  }
});

const flags = (p: Partial<MatchFlags> = {}): MatchFlags => ({
  eligible: true, subjects_matched: 2, subjects_total: 2, area: true, budget: true, days: true, times: true, ...p,
});

test("score: weights add up to 100 and a perfect tutor scores 100", () => {
  assert.equal(Object.values(MATCH_WEIGHTS).reduce((a, b) => a + b, 0), 100);
  const m = scoreMatch(flags());
  assert.equal(m.score, 100);
  assert.equal(m.cautions.length, 0);
  assert.ok(m.reasons.some((r) => r.includes("all 2 subjects")));
});

test("score: each factor moves the score the documented amount", () => {
  assert.equal(scoreMatch(flags({ subjects_matched: 1 })).score, 100 - 15);
  assert.equal(scoreMatch(flags({ area: false })).score, 100 - MATCH_WEIGHTS.area);
  assert.equal(scoreMatch(flags({ area: null })).score, 100, "area does not apply to online requests");
  assert.equal(scoreMatch(flags({ budget: false })).score, 100 - MATCH_WEIGHTS.budget);
  assert.equal(scoreMatch(flags({ budget: null })).score, 100 - MATCH_WEIGHTS.budget / 2);
  assert.equal(scoreMatch(flags({ days: false })).score, 100 - MATCH_WEIGHTS.days);
  assert.equal(scoreMatch(flags({ times: false })).score, 100 - MATCH_WEIGHTS.times);
});

test("score: explanations name the problem", () => {
  const m = scoreMatch(flags({ budget: false, area: false, subjects_matched: 1 }));
  assert.ok(m.cautions.some((c) => c.includes("above your budget")));
  assert.ok(m.cautions.some((c) => c.includes("preferred area")));
  assert.ok(m.cautions.some((c) => c.includes("every subject")));
  assert.ok(m.reasons.some((r) => r.includes("1 of your 2")));
  assert.ok(scoreMatch(flags({ subjects_total: 0, subjects_matched: 0 })).score >= 0, "never divides by zero");
});

test("ranking: best score first, ties broken by name", () => {
  const ranked = rankMatches([
    { display_name: "Zara", flags: flags({ budget: false }) },
    { display_name: "Bilal", flags: flags() },
    { display_name: "Amna", flags: flags() },
  ]);
  assert.deepEqual(ranked.map((r) => r.display_name), ["Amna", "Bilal", "Zara"]);
});

test("coerceDraft never trusts the browser", () => {
  const d = coerceDraft({ student: 5, subjects: ["physics", 7, { x: 1 }], areas: "dha", goals: "ok", extra: null, __proto__: { admin: true } });
  assert.equal(d.student, "");
  assert.deepEqual(d.subjects, ["physics"]);
  assert.deepEqual(d.areas, []);
  assert.equal(d.goals, "ok");
  assert.deepEqual(Object.keys(d).sort(), Object.keys(emptyDraft()).sort());
  assert.deepEqual(Object.keys(coerceDraft(null)).sort(), Object.keys(emptyDraft()).sort());
  assert.equal(coerceDraft("nonsense").mode, "");
});
