"use server";

import type { FormState } from "@/lib/auth/types";
import { createPublicClient } from "@/lib/supabase/public";
import { contactErrorMessage, validateContactMessage } from "./rules";

/**
 * Public Contact Us form. Anyone can send; nobody can read (only admins, via RLS).
 * Spam protection: hidden honeypot field + database limits per email and per hour.
 * There is no CAPTCHA yet.
 */
export async function submitContactAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const input = {
    name: formData.get("name"), email: formData.get("email"), topic: formData.get("topic"),
    message: formData.get("message"), website: formData.get("website"),
  };
  const values = { name: String(input.name ?? ""), email: String(input.email ?? ""), topic: String(input.topic ?? ""), message: String(input.message ?? "") };

  const parsed = validateContactMessage(input);
  if (!parsed.ok) {
    // Bots get the same friendly answer as people, but nothing is stored.
    if (parsed.spam) return { status: "success", message: "Thank you. Your message has been sent." };
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: parsed.errors, values };
  }

  const supabase = createPublicClient();
  if (!supabase) return { status: "error", message: "Messages are not available right now. Please try again later.", values };

  const { error } = await supabase.from("contact_messages").insert(parsed.data); // no .select(): visitors cannot read rows back
  if (error) {
    console.error("[contact] insert failed:", error.code, error.message);
    return { status: "error", message: contactErrorMessage(error.message), values };
  }
  return { status: "success", message: "Thank you. Your message has been sent. We will reply by email." };
}
