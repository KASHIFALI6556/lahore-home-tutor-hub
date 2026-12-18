"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/types";
import { normalizePkMobile } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_ACTION_INFO, validateAccountChange, validateAdminSettings, validateRequestAction } from "./rules";

/**
 * Admin write actions. Each one checks the role here, then calls a database function that
 * checks again (is_admin()) and refuses anything not allowed. The page check is never the only gate.
 */

type DbError = { code?: string; message: string };
function friendly(error: DbError): string {
  console.error("[admin] action failed:", error.code, error.message);
  if (error.code === "P0001") return error.message; // plain-English messages raised by our SQL functions
  if (error.code === "42501") return "Administrator access is required.";
  if (error.code === "PGRST202") return "The Phase 5 database update has not been run yet. See supabase/SETUP-PHASE5.md.";
  return "The change could not be saved. Please try again.";
}

const firstError = (errors: Record<string, string>) => Object.values(errors)[0] ?? "Please check the form.";

// ------------------------------------------------------------------ suspend / reactivate
export async function setAccountStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireRole("admin");
  const parsed = validateAccountChange({
    userId: formData.get("userId"), status: formData.get("status"), reason: formData.get("reason"),
    selfId: me.id, targetRole: String(formData.get("targetRole") ?? ""),
  });
  if (!parsed.ok) return { status: "error", message: firstError(parsed.errors), fieldErrors: parsed.errors, values: { reason: String(formData.get("reason") ?? "") } };

  const { userId, status, reason } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_account_status", { p_user: userId, p_status: status, p_reason: reason });
  if (error) return { status: "error", message: friendly(error), values: { reason: reason ?? "" } };

  const r = (data ?? {}) as { responses_withdrawn?: number; selections_undone?: number; confirmed_arrangements?: number; open_requests_hidden?: number };
  let message = status === "suspended" ? "Account suspended." : "Account reactivated.";
  if (status === "suspended") {
    const parts: string[] = [];
    if (r.selections_undone) parts.push(`${r.selections_undone} parent selection(s) were undone and the parents notified`);
    if (r.responses_withdrawn) parts.push(`${r.responses_withdrawn} open response(s) were withdrawn`);
    if (r.open_requests_hidden) parts.push(`${r.open_requests_hidden} open request(s) are now hidden from tutors`);
    if (parts.length) message += ` ${parts.join("; ")}.`;
    if (r.confirmed_arrangements) message += ` Note: ${r.confirmed_arrangements} confirmed arrangement(s) were NOT changed. Review them in Tuition requests.`;
  }
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath(`/admin/teachers/${userId}`);
  revalidatePath("/admin/users");
  revalidatePath("/admin/teachers");
  revalidatePath("/admin");
  revalidatePath("/find-a-tutor");
  return { status: "success", message };
}

// ------------------------------------------------------------------ request decisions
export async function adminRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole("admin");
  const parsed = validateRequestAction({ requestId: formData.get("requestId"), action: formData.get("action"), note: formData.get("note") });
  if (!parsed.ok) return { status: "error", message: firstError(parsed.errors), fieldErrors: parsed.errors, values: { note: String(formData.get("note") ?? "") } };

  const { requestId, action, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_request_action", { p_request: requestId, p_action: action, p_note: note });
  if (error) return { status: "error", message: friendly(error), values: { note: note ?? "" } };

  revalidatePath(`/admin/requests/${requestId}`);
  revalidatePath("/admin/requests");
  revalidatePath("/admin");
  revalidatePath(`/dashboard/parent/requests/${requestId}`);
  return { status: "success", message: ADMIN_ACTION_INFO[action].done };
}

// ------------------------------------------------------------------ the admin's own name and phone
export async function updateAdminSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireRole("admin");
  const values = { fullName: String(formData.get("fullName") ?? ""), phone: String(formData.get("phone") ?? "") };
  const parsed = validateAdminSettings(values, normalizePkMobile);
  if (!parsed.ok) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: parsed.errors, values };

  const supabase = await createClient();
  // Only full_name and phone can be written by any user (column privileges). Role and email cannot.
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName, phone: parsed.data.phone }).eq("id", me.id);
  if (error) return { status: "error", message: friendly(error), values };
  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  return { status: "success", message: "Saved." };
}
