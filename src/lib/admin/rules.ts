/**
 * Admin dashboard rules: URL parameters, paging, labels and the checks behind every admin action.
 * Pure TypeScript (no React, Next or Supabase) so `npm test` can run it.
 * The database functions in supabase/migrations/..phase5_admin.sql enforce the same rules; this
 * file only gives the admin clear messages before anything is sent.
 */

export const PAGE_SIZE = 25;

type Raw = string | string[] | undefined;
const first = (v: Raw): string => (Array.isArray(v) ? v[0] ?? "" : v ?? "");

/** Page number from the URL: a whole number from 1 to 10,000, otherwise 1. */
export function parsePage(v: Raw): number {
  const s = first(v).trim();
  if (!/^\d{1,5}$/.test(s)) return 1;
  const n = Number(s);
  return n >= 1 && n <= 10000 ? n : 1;
}

/** Search text from the URL: trimmed, single spaces, at most 100 characters, no control characters. */
export function parseSearch(v: Raw): string {
  return first(v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
}

/** Returns the value only if it is one of the allowed ids; otherwise the fallback. */
export function pickParam<T extends string>(v: Raw, allowed: readonly T[], fallback: T): T;
export function pickParam<T extends string>(v: Raw, allowed: readonly T[], fallback: null): T | null;
export function pickParam<T extends string>(v: Raw, allowed: readonly T[], fallback: T | null): T | null {
  const s = first(v);
  return (allowed as readonly string[]).includes(s) ? (s as T) : fallback;
}

export type PageInfo = { page: number; pages: number; from: number; to: number; total: number; offset: number };
export function pageInfo(total: number, page: number, size = PAGE_SIZE): PageInfo {
  const pages = Math.max(1, Math.ceil(Math.max(0, total) / size));
  const p = Math.min(Math.max(1, page), pages);
  const offset = (p - 1) * size;
  return { page: p, pages, total, offset, from: total === 0 ? 0 : offset + 1, to: Math.min(total, offset + size) };
}

/** Builds "/admin/x?a=1&b=2", leaving out empty values. Keeps filters when paging. */
export function hrefWith(path: string, params: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

// ------------------------------------------------------------------ accounts
export const ACCOUNT_STATUSES = ["active", "suspended"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = { active: "Active", suspended: "Suspended" };
export const ROLES = ["parent", "teacher", "admin"] as const;
export type AdminRole = (typeof ROLES)[number];
export const ROLE_LABEL: Record<AdminRole, string> = { parent: "Parent", teacher: "Tutor", admin: "Admin" };

export type Errors = Record<string, string>;
export type Check<T> = { ok: true; data: T } | { ok: false; errors: Errors };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

const cleanNote = (v: unknown) => String(v ?? "").replace(/\r\n/g, "\n").trim();

/** Suspending needs a reason (10 to 500 characters; the person sees it). Reactivating does not. */
export function validateAccountChange(input: { userId: unknown; status: unknown; reason: unknown; selfId: string; targetRole?: string }):
  Check<{ userId: string; status: AccountStatus; reason: string | null }> {
  const errors: Errors = {};
  const userId = String(input.userId ?? "");
  const status = String(input.status ?? "");
  const reason = cleanNote(input.reason);
  if (!isUuid(userId)) errors.userId = "Invalid account.";
  else if (userId === input.selfId) errors.userId = "You cannot change your own account status.";
  if (input.targetRole === "admin") errors.userId = "Administrator accounts can only be changed in the Supabase SQL Editor.";
  if (!(ACCOUNT_STATUSES as readonly string[]).includes(status)) errors.status = "Unknown status.";
  if (status === "suspended" && (reason.length < 10 || reason.length > 500)) errors.reason = "Give a reason between 10 and 500 characters. The person will see it.";
  if (status === "active" && reason.length > 500) errors.reason = "Please keep the note under 500 characters.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { userId, status: status as AccountStatus, reason: reason || null } };
}

// ------------------------------------------------------------------ requests (same status ids as Phase 4)
export const ADMIN_REQUEST_STATUSES = ["submitted", "responses_received", "tutor_selected", "confirmed", "completed", "cancelled"] as const;
export type AdminRequestStatus = (typeof ADMIN_REQUEST_STATUSES)[number];
export type AdminRequestAction = "confirm" | "reset_selection" | "complete" | "cancel";

/** What an admin may do in each status. Mirrors admin_request_action() in the database. */
export const ADMIN_REQUEST_ACTIONS: Record<AdminRequestStatus, AdminRequestAction[]> = {
  submitted: ["cancel"],
  responses_received: ["cancel"],
  tutor_selected: ["confirm", "reset_selection", "cancel"],
  confirmed: ["complete", "cancel"],
  completed: [],
  cancelled: [],
};
export const NOTE_REQUIRED: Record<AdminRequestAction, boolean> = { confirm: true, reset_selection: true, cancel: true, complete: false };

export const ADMIN_ACTION_INFO: Record<AdminRequestAction, { label: string; confirm: string; done: string }> = {
  confirm: {
    label: "Confirm for the tutor",
    confirm: "Confirm this arrangement on the selected tutor’s behalf? Only do this after speaking to the tutor. Parent and tutor will see each other’s contact details.",
    done: "Confirmed. Parent and tutor were notified.",
  },
  reset_selection: {
    label: "Reset tutor selection",
    confirm: "Remove the parent’s tutor selection? The parent will be asked to choose again.",
    done: "Selection reset. The parent was notified.",
  },
  complete: { label: "Mark as completed", confirm: "Mark this arrangement as completed?", done: "Marked as completed." },
  cancel: { label: "Cancel request", confirm: "Cancel this request? This cannot be undone. The parent and any selected tutor will be notified.", done: "Request cancelled." },
};

export function validateRequestAction(input: { requestId: unknown; action: unknown; note: unknown; status?: AdminRequestStatus }):
  Check<{ requestId: string; action: AdminRequestAction; note: string | null }> {
  const errors: Errors = {};
  const requestId = String(input.requestId ?? "");
  const action = String(input.action ?? "") as AdminRequestAction;
  const note = cleanNote(input.note);
  if (!isUuid(requestId)) errors.requestId = "Invalid request.";
  if (!(action in NOTE_REQUIRED)) errors.action = "Unknown action.";
  else {
    if (input.status && !ADMIN_REQUEST_ACTIONS[input.status].includes(action)) errors.action = "This action is not possible in the request’s current status.";
    if (NOTE_REQUIRED[action] && note.length < 10) errors.note = "Write a short reason (at least 10 characters). It is kept in the request history.";
  }
  if (note.length > 500) errors.note = "Please keep the note under 500 characters.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { requestId, action, note: note || null } };
}

// ------------------------------------------------------------------ contact messages (stored ids from Phase 4)
export const MESSAGE_STATUSES = ["new", "read", "closed"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
/** The database keeps Phase 4's ids; the admin sees these names. */
export const MESSAGE_STATUS_LABEL: Record<MessageStatus, string> = { new: "New", read: "In progress", closed: "Resolved" };

// ------------------------------------------------------------------ activity log
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  teacher_approved: "Tutor approved",
  teacher_rejected: "Tutor rejected",
  teacher_changes_requested: "Tutor changes requested",
  teacher_review_started: "Tutor review started",
  teacher_status_changed: "Tutor status changed",
  account_suspended: "Account suspended",
  account_reactivated: "Account reactivated",
  request_confirm: "Request confirmed",
  request_reset_selection: "Request selection reset",
  request_complete: "Request completed",
  request_cancel: "Request cancelled",
  message_status_changed: "Message status changed",
};
export const AUDIT_GROUPS = [
  { id: "teacher", label: "Tutor reviews" },
  { id: "account", label: "Accounts" },
  { id: "request", label: "Requests" },
  { id: "message", label: "Messages" },
] as const;
export type AuditGroup = (typeof AUDIT_GROUPS)[number]["id"];
export const auditLabel = (action: string) => AUDIT_ACTION_LABEL[action] ?? action.replace(/_/g, " ");

// ------------------------------------------------------------------ admin's own settings
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]+$/u;
export function validateAdminSettings(input: { fullName: unknown; phone: unknown }, normalizePhone: (v: string) => string | null):
  Check<{ fullName: string; phone: string | null }> {
  const errors: Errors = {};
  const fullName = String(input.fullName ?? "").replace(/\s+/g, " ").trim();
  const rawPhone = String(input.phone ?? "").trim();
  if (fullName.length < 2 || fullName.length > 100 || !NAME.test(fullName)) errors.fullName = "Enter your full name (letters only, at least 2 characters).";
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) errors.phone = "Enter a Pakistani mobile number, for example 0300 1234567, or leave it empty.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { fullName, phone } };
}

// ------------------------------------------------------------------ reports
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12" -> "Dec 2026". Anything else is returned unchanged. */
export function monthLabel(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const i = Number(m[2]) - 1;
  return i >= 0 && i < 12 ? `${MONTHS[i]} ${m[1]}` : ym;
}

/** Bar width as a percentage of the largest value; a non-zero value is always at least visible. */
export function barPercent(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(2, Math.round((value / max) * 100));
}

/** Turns {"a": 3, "b": 1} into rows in a fixed order, adding zeros for missing keys. */
export function countsInOrder<K extends string>(counts: Record<string, number> | null | undefined, order: readonly K[]): { id: K; count: number }[] {
  return order.map((id) => ({ id, count: Number(counts?.[id] ?? 0) || 0 }));
}
