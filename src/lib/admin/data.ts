import { createClient } from "@/lib/supabase/server";
import type { MatchFlags, RequestStatus, ResponseStatus } from "@/lib/requests/rules";
import type { VerificationStatus } from "@/lib/teacher/rules";
import { PAGE_SIZE, type AccountStatus, type AdminRole, type MessageStatus } from "./rules";

/**
 * Read helpers for the admin pages. Every one calls a database function that checks
 * is_admin() itself, so these return nothing useful to anyone else even if called by mistake.
 * Errors are logged without data and returned as `error: true` so pages can show a message.
 */
type Loaded<T> = { data: T; error: false } | { data: null; error: true };
type Listed<T> = { total: number; rows: T[] };

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<Loaded<T>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`[admin] ${fn} failed:`, error.code, error.message);
    return { data: null, error: true };
  }
  return { data: data as T, error: false };
}

const offsetFor = (page: number) => (Math.max(1, page) - 1) * PAGE_SIZE;

// ------------------------------------------------------------------ overview
export type RecentUser = { id: string; full_name: string | null; role: AdminRole; account_status: AccountStatus; created_at: string };
export type RecentRequest = { id: string; reference: string; class_or_grade: string; curriculum: string; subjects: string[]; preferred_mode: string; status: RequestStatus; created_at: string };
export type DashboardStats = {
  users: { total: number; parents: number; teachers: number; admins: number; suspended: number; new_7_days: number; new_30_days: number };
  teachers_by_status: Record<string, number>;
  teachers_suspended: number;
  requests_by_status: Record<string, number>;
  requests_total: number;
  requests_new_7_days: number;
  messages_by_status: Record<string, number>;
  recent_users: RecentUser[];
  recent_requests: RecentRequest[];
};
export const loadDashboardStats = () => rpc<DashboardStats>("admin_dashboard_stats");

// ------------------------------------------------------------------ reports
export type ReportStats = {
  months: number;
  by_month: { month: string; parents: number; teachers: number; requests: number }[];
  verification: Record<string, number>;
  request_status: Record<string, number>;
  request_modes: Record<string, number>;
  top_subjects: { id: string; count: number }[];
  top_areas: { id: string; count: number }[];
  top_classes: { id: string; count: number }[];
};
export const loadReportStats = (months: number) => rpc<ReportStats>("admin_report_stats", { p_months: months });

// ------------------------------------------------------------------ users
export type UserRow = {
  id: string; full_name: string | null; email: string | null; phone: string | null; role: AdminRole; account_status: AccountStatus;
  created_at: string; last_sign_in_at: string | null; teacher_status: VerificationStatus | null; request_count: number;
};
export const listUsers = (q: { search: string; role: string | null; status: string | null; sort: string; page: number }) =>
  rpc<Listed<UserRow>>("admin_list_users", {
    p_search: q.search || null, p_role: q.role, p_status: q.status, p_sort: q.sort, p_limit: PAGE_SIZE, p_offset: offsetFor(q.page),
  });

export type UserDetail = {
  profile: {
    id: string; full_name: string | null; email: string | null; phone: string | null; role: AdminRole; account_status: AccountStatus;
    suspended_at: string | null; suspension_reason: string | null; suspended_by_name: string | null; terms_accepted_at: string | null;
    created_at: string; updated_at: string; last_sign_in_at: string | null; parent_area: string | null;
  };
  teacher: { slug: string; display_name: string | null; verification_status: VerificationStatus; submitted_at: string | null } | null;
  requests: { id: string; reference: string; status: RequestStatus; class_or_grade: string; subjects: string[]; created_at: string }[];
  responses: { request_id: string; reference: string; request_status: RequestStatus; status: ResponseStatus; initiated_by: string; updated_at: string }[];
  activity: { at: string; what: string }[];
  impact: { requests: number; active_requests: number; responses: number; confirmed_as_tutor: number; documents: number; qualifications: number; notifications: number };
};
export const loadUser = (id: string) => rpc<UserDetail | null>("admin_get_user", { p_user: id });

// ------------------------------------------------------------------ teachers
export type TeacherRow = {
  id: string; full_name: string | null; display_name: string | null; email: string | null; phone: string | null; slug: string;
  verification_status: VerificationStatus; account_status: AccountStatus; subjects: string[]; area: string | null;
  experience_years: number | null; submitted_at: string | null; reviewed_at: string | null; created_at: string;
};
export const listTeachers = (q: { search: string; status: string; account: string | null; sort: string; page: number }) =>
  rpc<Listed<TeacherRow>>("admin_list_teachers", {
    p_search: q.search || null, p_status: q.status, p_account: q.account, p_sort: q.sort, p_limit: PAGE_SIZE, p_offset: offsetFor(q.page),
  });

// ------------------------------------------------------------------ requests
export type RequestRow = {
  id: string; reference: string; parent_id: string; parent_name: string | null; class_or_grade: string; curriculum: string; subjects: string[];
  preferred_mode: string; preferred_areas: string[]; preferred_days: string[]; preferred_time_slots: string[];
  budget_min: number | null; budget_max: number; budget_basis: string; status: RequestStatus; created_at: string; updated_at: string; interested_count: number;
};
export const listRequests = (q: { search: string; status: string | null; mode: string | null; sort: string; page: number }) =>
  rpc<Listed<RequestRow>>("admin_list_requests", {
    p_search: q.search || null, p_status: q.status, p_mode: q.mode, p_sort: q.sort, p_limit: PAGE_SIZE, p_offset: offsetFor(q.page),
  });

export type RequestDetail = {
  request: {
    id: string; reference: string; parent_id: string; class_or_grade: string; curriculum: string; subjects: string[]; learning_goals: string | null;
    preferred_mode: string; preferred_areas: string[]; preferred_days: string[]; preferred_time_slots: string[];
    budget_min: number | null; budget_max: number; budget_basis: string; preferred_tutor_gender: string | null;
    additional_requirements: string | null; status: RequestStatus; selected_teacher_id: string | null; created_at: string; updated_at: string;
  };
  private: { student_display_name: string; school_name: string | null; parent_name: string; contact_phone: string; contact_method: string; address: string | null } | null;
  parent: { id: string; full_name: string | null; email: string | null; account_status: AccountStatus } | null;
  selected_teacher: { id: string; display_name: string | null; slug: string; verification_status: VerificationStatus; account_status: AccountStatus } | null;
  responses: {
    teacher_id: string; display_name: string | null; slug: string; verification_status: VerificationStatus; account_status: AccountStatus;
    status: ResponseStatus; initiated_by: "teacher" | "parent"; message: string | null; created_at: string; updated_at: string; flags: MatchFlags;
  }[];
  events: { id: number; from_status: string | null; to_status: string; actor_role: string; actor_name: string | null; note: string | null; created_at: string }[];
};
export const loadRequest = (id: string) => rpc<RequestDetail | null>("admin_get_request", { p_request: id });

/** Approved, active tutors who match the request (Phase 4 matching, admin access). */
export type AdminMatch = {
  slug: string; display_name: string | null; avatar_path: string | null; experience_years: number | null; highest_qualification: string | null;
  fee_amount: number | null; fee_basis: string | null; response_status: ResponseStatus | null; flags: MatchFlags;
};
export const loadMatches = (id: string) => rpc<AdminMatch[]>("match_tutors_for_request", { p_request: id });

// ------------------------------------------------------------------ messages
export type MessageRow = { id: string; name: string; email: string; topic: string; message: string; status: MessageStatus; created_at: string };
export const listMessages = (q: { search: string; status: string | null; page: number }) =>
  rpc<Listed<MessageRow>>("admin_list_messages", {
    p_search: q.search || null, p_status: q.status, p_limit: PAGE_SIZE, p_offset: offsetFor(q.page),
  });

// ------------------------------------------------------------------ activity log (plain table read; RLS lets only admins see rows)
export type AuditRow = {
  id: number; action: string; target_type: string; target_id: string | null; target_label: string | null;
  summary: string; details: Record<string, unknown>; created_at: string; actor: { full_name: string | null; email: string | null } | null;
};
export async function listAudit(q: { group: string | null; page: number }): Promise<Loaded<Listed<AuditRow>>> {
  const supabase = await createClient();
  let query = supabase
    .from("admin_audit_log")
    .select("id, action, target_type, target_id, target_label, summary, details, created_at, actor:profiles!admin_audit_log_actor_id_fkey(full_name, email)", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offsetFor(q.page), offsetFor(q.page) + PAGE_SIZE - 1);
  if (q.group === "teacher") query = query.like("action", "teacher%");
  else if (q.group === "account") query = query.like("action", "account%");
  else if (q.group === "request") query = query.like("action", "request%");
  else if (q.group === "message") query = query.like("action", "message%");
  const { data, error, count } = await query;
  if (error) {
    console.error("[admin] audit log failed:", error.code, error.message);
    return { data: null, error: true };
  }
  return { data: { total: count ?? 0, rows: (data ?? []) as unknown as AuditRow[] }, error: false };
}
