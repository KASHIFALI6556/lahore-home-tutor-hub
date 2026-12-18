import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePkMobile } from "../auth/validation.ts";
import {
  CHECKS, DOC_MAX_BYTES, AVATAR_MAX_BYTES, STATUS_INFO, VERIFICATION_STATUSES, avatarPath, completionPercent, docPath,
  firstIncompleteStep, isEditableStatus, isOwnAvatarPath, isOwnDocPath, sniffMime, stepProgress, submissionProblems,
  validateDocumentRegistration, validateExperience, validateFileContent, validateFileMeta, validateHighest,
  validatePersonal, validatePreferences, validateQualification, validateReview, cleanFileName,
  type Snapshot,
} from "./rules.ts";

const UID = "123e4567-e89b-42d3-a456-426614174000";
const FILE_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const ref = { areas: ["johar-town", "dha"], subjects: ["mathematics", "physics"], classes: ["class-9", "class-10"], curricula: ["punjab-board"] };

const empty = (): Snapshot => ({
  person: { full_name: null, phone: null, email: "t@example.com" },
  teacher: {
    id: UID, slug: "tutor-x", verification_status: "draft", display_name: null, bio: null, experience_years: null,
    subjects: [], classes: [], curricula: [], modes: [], area: null, city: "Lahore", gender: null, avatar_path: null,
    highest_qualification: null, teaching_areas: [], teaching_approach: null, experience_description: null,
    available_days: [], available_times: [], fee_amount: null, fee_basis: null, show_fee: false, max_travel_km: null,
    rejection_reason: null, submitted_at: null, reviewed_at: null,
  },
  qualifications: [], documents: [],
});
const doc = (t: string) => ({ id: t, doc_type: t, original_name: "a.pdf", mime_type: "application/pdf", size_bytes: 10, storage_path: "x", created_at: "" });
const complete = (): Snapshot => {
  const s = empty();
  s.person = { full_name: "Ayesha Khan", phone: "+923001234567", email: "t@example.com" };
  Object.assign(s.teacher, {
    display_name: "Ayesha K", bio: "x".repeat(60), experience_years: 4, subjects: ["mathematics"], classes: ["class-9"],
    curricula: ["punjab-board"], modes: ["home"], area: "dha", avatar_path: `${UID}/${FILE_ID}.jpg`, highest_qualification: "masters",
    teaching_areas: ["dha"], available_days: ["mon"], available_times: ["evening"], fee_amount: 1500, fee_basis: "per_hour",
  });
  s.qualifications = [{ id: "q", level: "masters", title: "MSc Physics", institution: "PU", field_of_study: null, graduation_year: 2020 }];
  s.documents = [doc("cnic_front"), doc("cnic_back"), doc("degree")];
  return s;
};

test("status list matches the product spec and every status has guidance", () => {
  assert.deepEqual([...VERIFICATION_STATUSES], ["draft", "submitted", "under_review", "approved", "rejected", "resubmission_required"]);
  for (const s of VERIFICATION_STATUSES) assert.ok(STATUS_INFO[s].message.length > 10);
});

test("only draft, rejected and resubmission_required are editable", () => {
  const editable = VERIFICATION_STATUSES.filter(isEditableStatus);
  assert.deepEqual(editable, ["draft", "rejected", "resubmission_required"]);
});

test("empty profile: 19 applicable problems (home-area check only applies to home tutors), 0%, starts at step 1", () => {
  const s = empty();
  assert.equal(CHECKS.length, 20);
  assert.equal(submissionProblems(s).length, 19);
  assert.equal(completionPercent(s), 0);
  assert.equal(firstIncompleteStep(s), 1);
});

test("complete profile: no problems, 100%, every step done", () => {
  const s = complete();
  assert.deepEqual(submissionProblems(s), []);
  assert.equal(completionPercent(s), 100);
  assert.ok(stepProgress(s).every((p) => p.done));
});

test("missing CNIC back and short bio are reported; progress points at the right step", () => {
  const s = complete();
  s.documents = [doc("cnic_front"), doc("degree")];
  s.teacher.bio = "too short";
  const problems = submissionProblems(s);
  assert.equal(problems.length, 2);
  assert.ok(problems.some((p) => p.includes("back of your CNIC")));
  assert.equal(firstIncompleteStep(s), 1);
  assert.equal(stepProgress(s)[4].done, false);
});

test("home tuition needs teaching areas, online-only does not", () => {
  const s = complete();
  s.teacher.teaching_areas = [];
  assert.equal(submissionProblems(s).length, 1);
  s.teacher.modes = ["online"];
  assert.equal(submissionProblems(s).length, 0);
  assert.equal(completionPercent(s), 100);
});

test("optional documents are not required", () => {
  const s = complete();
  assert.equal(s.documents.some((d) => d.doc_type === "teaching_certificate" || d.doc_type === "experience_letter"), false);
  assert.equal(submissionProblems(s).length, 0);
});

test("file meta: size and type limits", () => {
  assert.equal(validateFileMeta({ name: "a.jpg", size: 100, type: "image/jpeg" }, "avatar"), null);
  assert.ok(validateFileMeta({ name: "a.jpg", size: AVATAR_MAX_BYTES + 1, type: "image/jpeg" }, "avatar"));
  assert.ok(validateFileMeta({ name: "a.pdf", size: 100, type: "application/pdf" }, "avatar"));
  assert.equal(validateFileMeta({ name: "a.pdf", size: 100, type: "application/pdf" }, "document"), null);
  assert.ok(validateFileMeta({ name: "a.pdf", size: DOC_MAX_BYTES + 1, type: "application/pdf" }, "document"));
  assert.ok(validateFileMeta({ name: "a.exe", size: 100, type: "application/x-msdownload" }, "document"));
  assert.ok(validateFileMeta({ name: "a.pdf", size: 0, type: "application/pdf" }, "document"));
});

test("file content sniffing detects real types and rejects disguised files", () => {
  const bytes = (...n: number[]) => new Uint8Array(n);
  const text = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));
  assert.equal(sniffMime(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(sniffMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)), "image/png");
  assert.equal(sniffMime(text("%PDF-1.7")), "application/pdf");
  assert.equal(sniffMime(text("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(sniffMime(text("MZ\x90\0 this is an exe")), null);
  assert.equal(validateFileContent("application/pdf", text("%PDF-1.4")), null);
  assert.ok(validateFileContent("application/pdf", text("MZ not a pdf")));
  assert.ok(validateFileContent("image/png", bytes(0xff, 0xd8, 0xff)));
});

test("storage paths: only the owner's folder and exact shape are accepted", () => {
  const good = docPath(UID, "degree", "application/pdf", FILE_ID);
  assert.equal(good, `${UID}/degree/${FILE_ID}.pdf`);
  assert.equal(isOwnDocPath(UID, "degree", good), true);
  assert.equal(isOwnDocPath(UID, "degree", `${UID.replace("123e", "999e")}/degree/${FILE_ID}.pdf`), false);
  assert.equal(isOwnDocPath(UID, "cnic_front", good), false);
  assert.equal(isOwnDocPath(UID, "degree", `${UID}/degree/../../x.pdf`), false);
  assert.equal(isOwnDocPath(UID, "degree", `${UID}/degree/${FILE_ID}.exe`), false);
  const av = avatarPath(UID, "image/webp", FILE_ID);
  assert.equal(isOwnAvatarPath(UID, av), true);
  assert.equal(isOwnAvatarPath(UID, `${UID}/degree/${FILE_ID}.pdf`), false);
  assert.equal(isOwnAvatarPath("someone-else", av), false);
});

test("document registration validates type, path, mime and size", () => {
  const path = docPath(UID, "cnic_front", "image/jpeg", FILE_ID);
  const ok = validateDocumentRegistration({ docType: "cnic_front", path, name: "C:\\fakepath\\cnic.jpg", mime: "image/jpeg", size: 1000 }, UID);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.data.name, "cnic.jpg");
  for (const bad of [
    { docType: "passport", path, name: "a", mime: "image/jpeg", size: 1 },
    { docType: "cnic_front", path: "other/x.jpg", name: "a", mime: "image/jpeg", size: 1 },
    { docType: "cnic_front", path, name: "a", mime: "image/png", size: 1 },
    { docType: "cnic_front", path, name: "a", mime: "image/jpeg", size: DOC_MAX_BYTES + 1 },
    { docType: "cnic_front", path, name: "a", mime: "image/jpeg", size: 0 },
  ]) assert.equal(validateDocumentRegistration(bad, UID).ok, false);
  assert.equal(cleanFileName("..\\..\\evil\u0000.pdf"), "evil.pdf");
});

const ctx = { areaIds: ref.areas, normalizePhone: normalizePkMobile };
test("personal step", () => {
  const good = { fullName: " Ayesha  Khan ", displayName: "Ayesha K.", phone: "0300-1234567", area: "dha", gender: "female", bio: "b".repeat(80) };
  const r = validatePersonal(good, ctx);
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.data.phone, "+923001234567"); assert.equal(r.data.fullName, "Ayesha Khan"); }
  assert.equal(validatePersonal({ ...good, gender: "" }, ctx).ok, true);
  for (const patch of [{ fullName: "1" }, { displayName: "" }, { phone: "123" }, { area: "mars" }, { gender: "x" }, { bio: "short" }, { bio: "b".repeat(601) }]) {
    assert.equal(validatePersonal({ ...good, ...patch }, ctx).ok, false, JSON.stringify(patch));
  }
});

test("highest qualification and qualification entries", () => {
  assert.equal(validateHighest({ highest: "masters" }).ok, true);
  assert.equal(validateHighest({ highest: "certificate" }).ok, false);
  const q = { level: "bachelors", title: "BSc Mathematics", institution: "GCU Lahore", field: "Mathematics", year: "2019" };
  assert.equal(validateQualification(q, { currentYear: 2026 }).ok, true);
  assert.equal(validateQualification({ ...q, year: "" }, { currentYear: 2026 }).ok, true);
  for (const patch of [{ level: "x" }, { title: "a" }, { institution: "" }, { year: "1900" }, { year: "2099" }, { year: "abc" }]) {
    assert.equal(validateQualification({ ...q, ...patch }, { currentYear: 2026 }).ok, false, JSON.stringify(patch));
  }
});

test("experience step rejects unknown ids and out-of-range values", () => {
  const good = { years: "5", subjects: ["mathematics"], classes: ["class-9", "class-10"], curricula: ["punjab-board"], approach: "", description: "" };
  assert.equal(validateExperience(good, ref).ok, true);
  const fromForm = new FormData();
  fromForm.set("years", "0"); fromForm.append("subjects", "physics"); fromForm.append("subjects", "mathematics");
  fromForm.append("classes", "class-9"); fromForm.append("curricula", "punjab-board");
  const r = validateExperience(fromForm, ref);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.data.subjects, ["physics", "mathematics"]);
  for (const patch of [{ years: "61" }, { years: "-1" }, { years: "x" }, { subjects: [] }, { subjects: ["alchemy"] }, { classes: ["class-99"] }, { curricula: [] }, { approach: "a".repeat(801) }]) {
    assert.equal(validateExperience({ ...good, ...patch }, ref).ok, false, JSON.stringify(patch));
  }
});

test("preferences step", () => {
  const good = { modes: ["home", "online"], teachingAreas: ["dha"], days: ["mon", "fri"], times: ["evening"], feeAmount: "1500", feeBasis: "per_hour", showFee: "on", maxTravelKm: "8" };
  const r = validatePreferences(good, ref);
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.data.showFee, true); assert.equal(r.data.maxTravelKm, 8); }
  assert.equal(validatePreferences({ ...good, modes: ["online"], teachingAreas: [], maxTravelKm: "8" }, ref).ok, true);
  const online = validatePreferences({ ...good, modes: ["online"], maxTravelKm: "8" }, ref);
  if (online.ok) assert.equal(online.data.maxTravelKm, null);
  for (const patch of [{ modes: [] }, { modes: ["teleport"] }, { teachingAreas: [] }, { teachingAreas: ["mars"] }, { days: [] }, { days: ["xyz"] }, { times: [] },
    { feeAmount: "50" }, { feeAmount: "9999999" }, { feeAmount: "abc" }, { feeBasis: "per_year" }, { maxTravelKm: "500" }]) {
    assert.equal(validatePreferences({ ...good, ...patch }, ref).ok, false, JSON.stringify(patch));
  }
});

test("admin review input", () => {
  assert.equal(validateReview({ teacherId: UID, action: "approve", note: "" }).ok, true);
  assert.equal(validateReview({ teacherId: UID, action: "start_review" }).ok, true);
  assert.equal(validateReview({ teacherId: UID, action: "reject", note: "short" }).ok, false);
  assert.equal(validateReview({ teacherId: UID, action: "reject", note: "CNIC image is not readable." }).ok, true);
  assert.equal(validateReview({ teacherId: UID, action: "request_resubmission", note: "" }).ok, false);
  assert.equal(validateReview({ teacherId: "not-a-uuid", action: "approve" }).ok, false);
  assert.equal(validateReview({ teacherId: UID, action: "delete_everything" }).ok, false);
});
