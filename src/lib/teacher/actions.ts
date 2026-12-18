"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizePkMobile } from "@/lib/auth/validation";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/types";
import { areaOptions, classOptions, curriculumOptions, subjectOptions } from "@/lib/reference";
import { createClient } from "@/lib/supabase/server";
import { loadSnapshot } from "./data";
import {
  AVATAR_BUCKET, AVATAR_MAX_BYTES, AVATAR_MIME, DOC_BUCKET, DOC_MAX_BYTES, DOC_MIME, DOC_TYPES, echoValues, isEditableStatus, isLockedStatus, isOwnAvatarPath, isUuid, submissionProblems,
  validateDocumentRegistration, validateExperience, validateHighest, validatePersonal, validatePreferences, validateQualification,
  type StepNumber, type VerificationStatus,
} from "./rules";

const ONBOARDING = "/dashboard/teacher/onboarding";
type Db = Awaited<ReturnType<typeof createClient>>;
type DbError = { code?: string; message: string };
export type ActionResult = { ok: true } | { ok: false; error: string };

const ref = {
  areas: areaOptions.map((a) => a.id), subjects: subjectOptions.map((s) => s.id),
  classes: classOptions.map((c) => c.id), curricula: curriculumOptions.map((c) => c.id),
};

/** Logged-in teacher, or a redirect. Re-checked on EVERY action: the proxy alone is not trusted. */
async function teacherContext(): Promise<{ supabase: Db; uid: string }> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(ONBOARDING)}`);
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "teacher") redirect("/dashboard");
  return { supabase: await createClient(), uid: user.id };
}

async function statusOf(supabase: Db, uid: string): Promise<VerificationStatus | null> {
  const { data } = await supabase.from("teacher_profiles").select("verification_status").eq("id", uid).maybeSingle();
  return (data as { verification_status: VerificationStatus } | null)?.verification_status ?? null;
}

/**
 * Looks the uploaded file up in Storage and returns what Storage itself recorded (size, type),
 * so we never store numbers that only the browser claimed. null = the file is not there.
 */
async function findStoredObject(supabase: Db, bucket: string, path: string): Promise<{ size: number | null; mime: string | null } | null> {
  const slash = path.lastIndexOf("/");
  const folder = path.slice(0, slash);
  const file = path.slice(slash + 1);
  const { data, error } = await supabase.storage.from(bucket).list(folder, { search: file, limit: 10 });
  if (error || !data) return null;
  const found = data.find((o) => o.name === file);
  if (!found) return null;
  const meta = (found.metadata ?? {}) as { size?: unknown; mimetype?: unknown };
  return { size: typeof meta.size === "number" ? meta.size : null, mime: typeof meta.mimetype === "string" ? meta.mimetype : null };
}

const LOCKED_MSG = "Your application is being reviewed, so it can’t be edited right now. We will tell you the result on your dashboard.";
const NOT_EDITABLE_MSG = "This can’t be changed while your profile is approved or under review. If something needs correcting, contact us.";

function friendly(error: DbError): string {
  console.error("[teacher] database error:", error.code, error.message);
  if (error.code === "42501") return error.message.includes("being reviewed") ? LOCKED_MSG : "You are not allowed to do that right now.";
  if (error.code === "23514") return "One of the values is not allowed. Please check your answers.";
  return "Something went wrong while saving. Please try again.";
}
const fail = (message: string, fieldErrors?: Record<string, string>, values?: Record<string, string>): FormState => ({ status: "error", message, fieldErrors, values });

function afterSave(formData: FormData, step: StepNumber): FormState {
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  if (String(formData.get("intent") ?? "") === "next" && step < 5) redirect(`${ONBOARDING}?step=${step + 1}`);
  return { status: "success", message: "Saved. You can continue later from where you stopped." };
}

// ------------------------------------------------------------------ step 1
export async function savePersonalAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, uid } = await teacherContext();
  const values = echoValues(formData, ["fullName", "displayName", "phone", "area", "gender", "bio"], []);
  const parsed = validatePersonal(formData, { areaIds: ref.areas, normalizePhone: normalizePkMobile });
  if (!parsed.ok) return fail("Please fix the highlighted fields.", parsed.errors, values);
  const st = await statusOf(supabase, uid);
  if (st && isLockedStatus(st)) return fail(LOCKED_MSG, undefined, values);

  const d = parsed.data;
  const p = await supabase.from("profiles").update({ full_name: d.fullName, phone: d.phone }).eq("id", uid);
  if (p.error) return fail(friendly(p.error), undefined, values);
  const t = await supabase.from("teacher_profiles").update({ display_name: d.displayName, area: d.area, gender: d.gender, bio: d.bio, city: "Lahore" }).eq("id", uid);
  if (t.error) return fail(friendly(t.error), undefined, values);
  return afterSave(formData, 1);
}

// ------------------------------------------------------------------ step 2
export async function saveHighestQualificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, uid } = await teacherContext();
  const values = echoValues(formData, ["highest"], []);
  const parsed = validateHighest(formData);
  if (!parsed.ok) return fail("Please choose an option.", parsed.errors, values);
  const st = await statusOf(supabase, uid);
  if (st && isLockedStatus(st)) return fail(LOCKED_MSG, undefined, values);
  const { error } = await supabase.from("teacher_profiles").update({ highest_qualification: parsed.data.highest }).eq("id", uid);
  if (error) return fail(friendly(error), undefined, values);
  return afterSave(formData, 2);
}

export async function addQualificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, uid } = await teacherContext();
  const values = echoValues(formData, ["level", "title", "institution", "field", "year"], []);
  const parsed = validateQualification(formData, { currentYear: new Date().getFullYear() });
  if (!parsed.ok) return fail("Please fix the highlighted fields.", parsed.errors, values);
  const st = await statusOf(supabase, uid);
  if (st && !isEditableStatus(st)) return fail(isLockedStatus(st) ? LOCKED_MSG : NOT_EDITABLE_MSG, undefined, values);

  const d = parsed.data;
  const { error } = await supabase.from("teacher_qualifications").insert({
    teacher_id: uid, level: d.level, title: d.title, institution: d.institution, field_of_study: d.field, graduation_year: d.year,
  });
  if (error) {
    if (error.code === "42501") return fail("You can’t add another qualification right now (the limit is 10).", undefined, values);
    return fail(friendly(error), undefined, values);
  }
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  return { status: "success", message: "Qualification added." };
}

export async function deleteQualificationAction(id: string): Promise<ActionResult> {
  const { supabase, uid } = await teacherContext();
  if (!isUuid(id)) return { ok: false, error: "Invalid qualification." };
  const st = await statusOf(supabase, uid);
  if (st && !isEditableStatus(st)) return { ok: false, error: isLockedStatus(st) ? LOCKED_MSG : NOT_EDITABLE_MSG };
  const { error } = await supabase.from("teacher_qualifications").delete().eq("id", id).eq("teacher_id", uid);
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  return { ok: true };
}

// ------------------------------------------------------------------ step 3
export async function saveExperienceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, uid } = await teacherContext();
  const values = echoValues(formData, ["years", "approach", "description"], ["subjects", "classes", "curricula"]);
  const parsed = validateExperience(formData, ref);
  if (!parsed.ok) return fail("Please fix the highlighted fields.", parsed.errors, values);
  const st = await statusOf(supabase, uid);
  if (st && isLockedStatus(st)) return fail(LOCKED_MSG, undefined, values);

  const d = parsed.data;
  const { error } = await supabase.from("teacher_profiles").update({
    experience_years: d.years, subjects: d.subjects, classes: d.classes, curricula: d.curricula,
    teaching_approach: d.approach, experience_description: d.description,
  }).eq("id", uid);
  if (error) return fail(friendly(error), undefined, values);
  return afterSave(formData, 3);
}

// ------------------------------------------------------------------ step 4
export async function savePreferencesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, uid } = await teacherContext();
  const values = echoValues(formData, ["feeAmount", "feeBasis", "maxTravelKm", "showFee"], ["modes", "teachingAreas", "days", "times"]);
  const parsed = validatePreferences(formData, ref);
  if (!parsed.ok) return fail("Please fix the highlighted fields.", parsed.errors, values);
  const st = await statusOf(supabase, uid);
  if (st && isLockedStatus(st)) return fail(LOCKED_MSG, undefined, values);

  const d = parsed.data;
  const { error } = await supabase.from("teacher_profiles").update({
    modes: d.modes, teaching_areas: d.teachingAreas, available_days: d.days, available_times: d.times,
    fee_amount: d.feeAmount, fee_basis: d.feeBasis, show_fee: d.showFee, max_travel_km: d.maxTravelKm,
  }).eq("id", uid);
  if (error) return fail(friendly(error), undefined, values);
  return afterSave(formData, 4);
}

// ------------------------------------------------------------------ photo (called after the browser upload)
export async function setAvatarAction(path: string): Promise<ActionResult> {
  const { supabase, uid } = await teacherContext();
  if (!isOwnAvatarPath(uid, path)) return { ok: false, error: "The uploaded photo location is not valid." };
  const st = await statusOf(supabase, uid);
  if (st && isLockedStatus(st)) return { ok: false, error: LOCKED_MSG };

  // Make sure the file really arrived in Storage (and is acceptable) before recording it.
  const stored = await findStoredObject(supabase, AVATAR_BUCKET, path);
  if (!stored) return { ok: false, error: "The photo upload did not finish. Please try again." };
  if ((stored.mime && !AVATAR_MIME.includes(stored.mime)) || (stored.size !== null && stored.size > AVATAR_MAX_BYTES)) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    return { ok: false, error: "That photo is not allowed. Use a JPG, PNG or WebP image up to 2 MB." };
  }

  const { data: before } = await supabase.from("teacher_profiles").select("avatar_path").eq("id", uid).maybeSingle();
  const { error } = await supabase.from("teacher_profiles").update({ avatar_path: path }).eq("id", uid);
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    return { ok: false, error: friendly(error) };
  }
  const old = (before as { avatar_path: string | null } | null)?.avatar_path;
  if (old && old !== path) await supabase.storage.from(AVATAR_BUCKET).remove([old]); // best effort
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  return { ok: true };
}

// ------------------------------------------------------------------ documents (called after the browser upload)
export async function registerDocumentAction(input: { docType: string; path: string; name: string; mime: string; size: number }): Promise<ActionResult> {
  const { supabase, uid } = await teacherContext();
  const parsed = validateDocumentRegistration(input, uid);
  if (!parsed.ok) return { ok: false, error: parsed.errors.file ?? "Invalid file." };
  const d = parsed.data;

  const st = await statusOf(supabase, uid);
  if (st && !isEditableStatus(st)) return { ok: false, error: isLockedStatus(st) ? LOCKED_MSG : NOT_EDITABLE_MSG };

  const rule = DOC_TYPES.find((t) => t.id === d.docType);
  const { count } = await supabase.from("teacher_documents").select("id", { count: "exact", head: true }).eq("teacher_id", uid).eq("doc_type", d.docType);
  if (rule && (count ?? 0) >= rule.max) {
    await supabase.storage.from(DOC_BUCKET).remove([d.path]);
    return { ok: false, error: `You can add up to ${rule.max} file${rule.max === 1 ? "" : "s"} here. Remove one first.` };
  }

  const stored = await findStoredObject(supabase, DOC_BUCKET, d.path);
  if (!stored) return { ok: false, error: "The upload did not finish. Please try again." };
  const realMime = stored.mime ?? d.mime;
  const realSize = stored.size ?? d.size;
  if (!DOC_MIME.includes(realMime) || realMime !== d.mime || realSize < 1 || realSize > DOC_MAX_BYTES) {
    await supabase.storage.from(DOC_BUCKET).remove([d.path]);
    return { ok: false, error: "That file is not allowed. Use a PDF, JPG, PNG or WebP file up to 5 MB." };
  }

  const { error } = await supabase.from("teacher_documents").insert({
    teacher_id: uid, doc_type: d.docType, storage_path: d.path, original_name: d.name, mime_type: realMime, size_bytes: realSize,
  });
  if (error) {
    await supabase.storage.from(DOC_BUCKET).remove([d.path]);
    return { ok: false, error: friendly(error) };
  }
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  return { ok: true };
}

export async function deleteDocumentAction(id: string): Promise<ActionResult> {
  const { supabase, uid } = await teacherContext();
  if (!isUuid(id)) return { ok: false, error: "Invalid document." };
  const st = await statusOf(supabase, uid);
  if (st && !isEditableStatus(st)) return { ok: false, error: isLockedStatus(st) ? LOCKED_MSG : NOT_EDITABLE_MSG };

  const { data } = await supabase.from("teacher_documents").select("storage_path").eq("id", id).eq("teacher_id", uid).maybeSingle();
  const path = (data as { storage_path: string } | null)?.storage_path;
  if (!path) return { ok: false, error: "Document not found." };

  const removed = await supabase.storage.from(DOC_BUCKET).remove([path]);
  if (removed.error) return { ok: false, error: "Could not remove the file. Please try again." };
  const { error } = await supabase.from("teacher_documents").delete().eq("id", id).eq("teacher_id", uid);
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  return { ok: true };
}

// ------------------------------------------------------------------ submit
export async function submitForReviewAction(): Promise<FormState> {
  const { supabase, uid } = await teacherContext();
  const snap = await loadSnapshot(uid);
  if (!snap) return fail("We could not load your profile. Please try again.");
  if (!isEditableStatus(snap.teacher.verification_status)) return fail("This application can’t be submitted right now.");

  const problems = submissionProblems(snap);
  if (problems.length > 0) return fail(`Please finish these first: ${problems.join(" ")}`);

  // The database re-checks everything and is the final authority.
  const { error } = await supabase.rpc("submit_teacher_profile");
  if (error) {
    console.error("[teacher] submit failed:", error.code, error.message);
    return fail(error.code === "P0001" ? error.message : "We could not submit your application. Please try again.");
  }
  revalidatePath(ONBOARDING);
  revalidatePath("/dashboard/teacher");
  redirect("/dashboard/teacher");
}
