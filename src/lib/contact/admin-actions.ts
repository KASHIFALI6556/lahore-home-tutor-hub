"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/teacher/rules";

export type MessageResult = { ok: true } | { ok: false; error: string };

/** Admin only (checked here and again by Row Level Security on the table). */
export async function setMessageStatusAction(id: string, status: string): Promise<MessageResult> {
  await requireRole("admin");
  if (!isUuid(id) || !["new", "read", "closed"].includes(status)) return { ok: false, error: "Invalid request." };
  const supabase = await createClient();
  const { error } = await supabase.from("contact_messages").update({ status }).eq("id", id);
  if (error) {
    console.error("[admin] message status failed:", error.code, error.message);
    return { ok: false, error: "Could not update the message." };
  }
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { ok: true };
}
