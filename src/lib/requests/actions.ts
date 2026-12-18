"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth/session";
import { normalizePkMobile } from "@/lib/auth/validation";
import type { FormState, Role } from "@/lib/auth/types";
import { areaOptions, classOptions, curriculumOptions, subjectOptions } from "@/lib/reference";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/teacher/rules";
import {
  REQUEST_FIELD_STEP, coerceDraft, validateDraft, type Errors, type ParentAction, type TeacherAction,
} from "./rules";

export type ActionResult = { ok: true } | { ok: false; error: string };
export type CreateResult = { ok: true; id: string; reference: string } | { ok: false; error: string; fieldErrors?: Errors; step?: 1 | 2 | 3 };

const ref = {
  areas: areaOptions.map((o) => o.id), subjects: subjectOptions.map((o) => o.id),
  classes: classOptions.map((o) => o.id), curricula: curriculumOptions.map((o) => o.id),
};
const ctx = { ref, normalizePhone: normalizePkMobile };

/** Checked again on every action: the proxy and the page checks are never the only gate. */
async function roleContext(role: Role | "any") {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const profile = await getCurrentProfile();
  if (!profile || (role !== "any" && profile.role !== role)) redirect("/dashboard");
  return { supabase: await createClient(), uid: user.id };
}

type DbError = { code?: string; message: string };
/** The database functions raise plain-English messages (code P0001). Other errors stay generic. */
function friendly(error: DbError): string {
  console.error("[requests] database error:", error.code, error.message);
  if (error.code === "P0001") return error.message;
  if (error.code === "42501") return "You are not allowed to do that.";
  if (error.code === "23505") return "This was already submitted. Please refresh the page.";
  if (error.code === "23514") return "One of the values is not allowed. Please check your answers.";
  return "Something went wrong. Please try again.";
}

// ------------------------------------------------------------------ parent: create
export async function createRequestAction(rawDraft: unknown, key: string): Promise<CreateResult> {
  const { supabase } = await roleContext("parent");
  if (!isUuid(key)) return { ok: false, error: "Please reload the page and try again." };

  const parsed = validateDraft(coerceDraft(rawDraft), ctx);
  if (!parsed.ok) {
    const first = Object.keys(parsed.errors)[0];
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: parsed.errors, step: REQUEST_FIELD_STEP[first] };
  }
  const { data, error } = await supabase.rpc("create_tuition_request", { p_key: key, p_data: parsed.payload });
  if (error) return { ok: false, error: friendly(error) };
  const out = data as { id?: string; reference?: string } | null;
  if (!out?.id || !out.reference) return { ok: false, error: "Something went wrong. Please try again." };
  revalidatePath("/dashboard/parent");
  return { ok: true, id: out.id, reference: out.reference };
}

// ------------------------------------------------------------------ parent: invite / select / unselect / cancel / complete
const PARENT_ACTIONS: ParentAction[] = ["invite", "select", "unselect", "cancel", "complete"];
export async function parentActionAction(requestId: string, action: string, slug?: string): Promise<ActionResult> {
  const { supabase } = await roleContext("parent");
  if (!isUuid(requestId) || !PARENT_ACTIONS.includes(action as ParentAction)) return { ok: false, error: "Invalid request." };
  if (slug !== undefined && !/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return { ok: false, error: "Invalid tutor." };

  const { error } = await supabase.rpc("parent_request_action", { p_request: requestId, p_action: action, p_slug: slug ?? null });
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath(`/dashboard/parent/requests/${requestId}`);
  revalidatePath("/dashboard/parent");
  revalidatePath("/dashboard/notifications");
  return { ok: true };
}

// ------------------------------------------------------------------ tutor: interested / withdraw / decline / confirm
const TEACHER_ACTIONS: TeacherAction[] = ["interested", "withdraw", "decline", "confirm"];
export async function teacherResponseAction(requestId: string, action: string, message?: string): Promise<ActionResult> {
  const { supabase } = await roleContext("teacher");
  if (!isUuid(requestId) || !TEACHER_ACTIONS.includes(action as TeacherAction)) return { ok: false, error: "Invalid request." };
  const note = (message ?? "").trim().slice(0, 300);

  const { error } = await supabase.rpc("teacher_response_action", { p_request: requestId, p_action: action, p_message: note || null });
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath("/dashboard/teacher/opportunities");
  revalidatePath("/dashboard/teacher");
  revalidatePath("/dashboard/notifications");
  return { ok: true };
}

// ------------------------------------------------------------------ notifications (parents and tutors)
export async function markNotificationsReadAction(): Promise<ActionResult> {
  const { supabase, uid } = await roleContext("any");
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", uid).is("read_at", null);
  if (error) return { ok: false, error: friendly(error) };
  revalidatePath("/dashboard/notifications");
  revalidatePath("/dashboard/parent");
  revalidatePath("/dashboard/teacher");
  return { ok: true };
}

// ------------------------------------------------------------------ parent profile settings
export async function updateParentSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, uid } = await roleContext("parent");
  const fullName = String(formData.get("fullName") ?? "").replace(/\s+/g, " ").trim();
  const phoneRaw = String(formData.get("phone") ?? "");
  const area = String(formData.get("area") ?? "").trim();
  const values = { fullName, phone: phoneRaw, area };

  const errors: Errors = {};
  if (fullName.length < 2 || fullName.length > 100 || !/^[\p{L}\p{M}][\p{L}\p{M} .'’-]+$/u.test(fullName)) errors.fullName = "Enter your full name (letters only, at least 2 characters).";
  const phone = normalizePkMobile(phoneRaw);
  if (!phone) errors.phone = "Enter a Pakistani mobile number, for example 0300 1234567.";
  if (area && !ref.areas.includes(area)) errors.area = "Choose an area from the list.";
  if (Object.keys(errors).length || !phone) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: errors, values };

  const a = await supabase.from("profiles").update({ full_name: fullName, phone }).eq("id", uid);
  if (a.error) return { status: "error", message: friendly(a.error), values };
  const b = await supabase.from("parent_profiles").update({ area: area || null }).eq("id", uid);
  if (b.error) return { status: "error", message: friendly(b.error), values };
  revalidatePath("/dashboard/parent");
  revalidatePath("/dashboard/parent/settings");
  return { status: "success", message: "Saved." };
}
