import { createClient } from "@/lib/supabase/server";
import { DOC_BUCKET, type DocumentRecord, type EventRecord, type QualificationRecord, type Snapshot, type TeacherRecord } from "./rules";

const TEACHER_COLUMNS =
  "id, slug, verification_status, display_name, bio, experience_years, subjects, classes, curricula, modes, area, city, gender, avatar_path, " +
  "highest_qualification, teaching_areas, teaching_approach, experience_description, available_days, available_times, fee_amount, fee_basis, " +
  "show_fee, max_travel_km, rejection_reason, submitted_at, reviewed_at";

/**
 * Loads everything about one teacher as the CURRENT user. Row Level Security decides what is
 * visible: a teacher gets only their own rows, an admin gets any teacher, everyone else gets null.
 */
export async function loadSnapshot(teacherId: string): Promise<Snapshot | null> {
  const supabase = await createClient();
  const [person, teacher, quals, docs] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, email").eq("id", teacherId).maybeSingle(),
    supabase.from("teacher_profiles").select(TEACHER_COLUMNS).eq("id", teacherId).maybeSingle(),
    supabase.from("teacher_qualifications").select("id, level, title, institution, field_of_study, graduation_year").eq("teacher_id", teacherId).order("created_at"),
    supabase.from("teacher_documents").select("id, doc_type, original_name, mime_type, size_bytes, storage_path, created_at").eq("teacher_id", teacherId).order("created_at"),
  ]);
  for (const r of [person, teacher, quals, docs]) if (r.error) console.error("[teacher] load failed:", r.error.code, r.error.message);
  if (!person.data || !teacher.data) return null;
  return {
    person: person.data as Snapshot["person"],
    teacher: teacher.data as unknown as TeacherRecord,
    qualifications: (quals.data ?? []) as QualificationRecord[],
    documents: (docs.data ?? []) as DocumentRecord[],
  };
}

export async function loadEvents(teacherId: string): Promise<EventRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teacher_review_events")
    .select("id, from_status, to_status, note, created_at")
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) console.error("[teacher] events failed:", error.code, error.message);
  return (data ?? []) as EventRecord[];
}

/**
 * Short-lived (5 minute) signed links so an authorised person can open private files.
 * Storage only signs for people its policies allow (the owner and admins). The links are
 * created per page view, never stored, and never logged.
 */
export async function signedDocumentLinks(docs: DocumentRecord[]): Promise<Record<string, string>> {
  if (docs.length === 0) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(DOC_BUCKET).createSignedUrls(docs.map((d) => d.storage_path), 300);
  if (error || !data) {
    console.error("[teacher] could not sign document links");
    return {};
  }
  const byPath = new Map<string, string>();
  for (const r of data) if (r.path && r.signedUrl) byPath.set(r.path, r.signedUrl);
  const out: Record<string, string> = {};
  for (const d of docs) {
    const url = byPath.get(d.storage_path);
    if (url) out[d.id] = url;
  }
  return out;
}
