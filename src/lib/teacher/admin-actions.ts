"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";
import { validateReview, type ReviewAction } from "./rules";

const DONE: Record<ReviewAction, string> = {
  start_review: "Moved to “under review”.",
  approve: "Approved. The tutor is now eligible for public listing.",
  reject: "Rejected. The teacher can see your reason.",
  request_resubmission: "Changes requested. The teacher can see your note.",
};

/**
 * The only way a review status changes. The page check below is a convenience; the database
 * function `admin_review_teacher` independently refuses anyone who is not an admin.
 */
export async function reviewTeacherAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole("admin");
  const parsed = validateReview(formData);
  if (!parsed.ok) return { status: "error", message: Object.values(parsed.errors)[0], fieldErrors: parsed.errors };

  const { teacherId, action, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_review_teacher", { p_teacher: teacherId, p_action: action, p_note: note });
  if (error) {
    console.error("[admin] review failed:", error.code, error.message);
    if (error.code === "42501") return { status: "error", message: "Administrator access is required." };
    return { status: "error", message: error.code === "P0001" ? error.message : "The decision could not be saved. Please try again." };
  }
  revalidatePath(`/admin/teachers/${teacherId}`);
  revalidatePath("/admin/teachers");
  revalidatePath("/admin");
  revalidatePath("/dashboard/teacher");
  return { status: "success", message: DONE[action] };
}
