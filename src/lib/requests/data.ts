import { createClient } from "@/lib/supabase/server";
import type { ConfirmedContact, MatchedTutor, Opportunity, RequestResponse, RequestStatus } from "./rules";

/** Columns a parent may read (the database also blocks selected_teacher_id). */
const REQUEST_COLUMNS =
  "id, reference, class_or_grade, curriculum, subjects, learning_goals, preferred_mode, preferred_areas, preferred_days, preferred_time_slots, " +
  "budget_min, budget_max, budget_basis, preferred_tutor_gender, additional_requirements, status, created_at, updated_at";
const PRIVATE_COLUMNS = "student_display_name, school_name, parent_name, contact_phone, contact_method, address";

export type RequestRow = {
  id: string; reference: string; class_or_grade: string; curriculum: string; subjects: string[]; learning_goals: string | null;
  preferred_mode: string; preferred_areas: string[]; preferred_days: string[]; preferred_time_slots: string[];
  budget_min: number | null; budget_max: number; budget_basis: string; preferred_tutor_gender: string | null;
  additional_requirements: string | null; status: RequestStatus; created_at: string; updated_at: string;
};
export type PrivateRow = { student_display_name: string; school_name: string | null; parent_name: string; contact_phone: string; contact_method: string; address: string | null };
export type NotificationRow = { id: number; type: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

/** Row Level Security returns only the logged-in parent's own requests. */
export async function listMyRequests(): Promise<{ rows: RequestRow[]; failed: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("tuition_requests").select(REQUEST_COLUMNS).order("created_at", { ascending: false }).limit(100);
  if (error) console.error("[requests] list failed:", error.code, error.message);
  return { rows: (data ?? []) as unknown as RequestRow[], failed: Boolean(error) };
}

export async function getMyRequest(id: string): Promise<{ request: RequestRow; priv: PrivateRow | null } | null> {
  const supabase = await createClient();
  const [req, priv] = await Promise.all([
    supabase.from("tuition_requests").select(REQUEST_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("tuition_request_private").select(PRIVATE_COLUMNS).eq("request_id", id).maybeSingle(),
  ]);
  if (req.error) console.error("[requests] load failed:", req.error.code, req.error.message);
  if (!req.data) return null;
  return { request: req.data as unknown as RequestRow, priv: (priv.data as PrivateRow | null) ?? null };
}

async function rpc<T>(name: string, args: Record<string, unknown>, fallback: T): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    console.error(`[requests] ${name} failed:`, error.code, error.message);
    return fallback;
  }
  return (data ?? fallback) as T;
}

export const getMatches = (requestId: string) => rpc<MatchedTutor[]>("match_tutors_for_request", { p_request: requestId }, []);
export const getResponses = (requestId: string) => rpc<RequestResponse[]>("get_request_responses", { p_request: requestId }, []);
export const getOpportunities = () => rpc<Opportunity[]>("list_opportunities", {}, []);
export const getConfirmedContact = (requestId: string) => rpc<ConfirmedContact | null>("get_confirmed_contact", { p_request: requestId }, null);

export async function getNotifications(limit = 30): Promise<NotificationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("notifications").select("id, type, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(limit);
  if (error) console.error("[notifications] load failed:", error.code, error.message);
  return (data ?? []) as NotificationRow[];
}

export async function countUnread(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}
