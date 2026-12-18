"use server";

import { redirect } from "next/navigation";
import { areaOptions } from "@/lib/reference";
import { site } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./types";
import {
  safeNextPath, validateEmailOnly, validateLogin, validateNewPassword, validateRegistration,
} from "./validation";

const NOT_CONFIGURED: FormState = {
  status: "error",
  message: "Accounts are not set up on this site yet. Please try again later.",
};
const GENERIC: FormState = { status: "error", message: "Something went wrong. Please try again in a moment." };

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

/** Explains WHY Supabase refused a password, using the reasons it returns (length, character types, leaked). */
function weakPasswordHelp(error: unknown): string {
  const raw = (error as { reasons?: unknown } | null)?.reasons;
  const reasons = Array.isArray(raw) ? raw.map(String) : [];
  const parts: string[] = [];
  if (reasons.includes("length")) parts.push("make it longer");
  if (reasons.includes("characters")) parts.push("mix uppercase and lowercase letters, numbers and a symbol such as # or !");
  if (reasons.includes("pwned")) parts.push("choose one that has not appeared in known data leaks");
  if (parts.length === 0) parts.push("make it longer (12 or more characters) and mix uppercase and lowercase letters, numbers and a symbol such as # or !");
  return `This password was not accepted. Please ${parts.join(", and ")}.`;
}


export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    role: str(formData, "role"), fullName: str(formData, "fullName"), email: str(formData, "email"),
    phone: str(formData, "phone"), area: str(formData, "area"),
  };
  const parsed = validateRegistration(formData, areaOptions.map((a) => a.id));
  if (!parsed.ok) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: parsed.errors, values };
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;

  const { role, fullName, email, phone, area, password } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${site.url}/auth/confirm?next=/dashboard`,
      // The database trigger re-checks all of this and only ever accepts parent/teacher.
      data: { role, full_name: fullName, phone, area, terms_accepted: "true" },
    },
  });

  if (error) {
    if (error.code === "weak_password") { const help = weakPasswordHelp(error); return { status: "error", message: help, fieldErrors: { password: help }, values }; }
    if (error.code === "user_already_exists") return { status: "error", message: "An account with this email may already exist. Try logging in, or reset your password.", values };
    if (error.code === "over_email_send_rate_limit" || error.status === 429) return { status: "error", message: "Too many attempts. Please wait a few minutes and try again.", values };
    if (error.code === "email_address_invalid") return { status: "error", message: "That email address can’t be used. Please check it.", fieldErrors: { email: "Enter a different email address." }, values };
    console.error("[auth] signUp failed:", error.code, error.message);
    return { ...GENERIC, values };
  }

  // Email confirmation switched off in Supabase: the person is already signed in.
  if (data.session) redirect("/dashboard");

  // Same message whether or not the address was already registered, so this form
  // can't be used to discover which emails have accounts.
  return { status: "success", message: `If ${email} can be registered, we have sent a verification link to it. Open the email and click the link to activate your account. Check your spam folder too.` };
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: str(formData, "email") };
  const parsed = validateLogin(formData);
  if (!parsed.ok) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: parsed.errors, values };
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { status: "error", message: "Please verify your email first. Open the link we sent you, then log in.", values };
    if (error.code === "invalid_credentials") return { status: "error", message: "Incorrect email or password.", values };
    if (error.code === "over_request_rate_limit" || error.status === 429) return { status: "error", message: "Too many attempts. Please wait a few minutes and try again.", values };
    console.error("[auth] signIn failed:", error.code, error.message);
    return { ...GENERIC, values };
  }
  redirect(safeNextPath(str(formData, "next")));
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: str(formData, "email") };
  const parsed = validateEmailOnly(formData);
  if (!parsed.ok) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: parsed.errors, values };
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${site.url}/auth/confirm?next=/reset-password`,
  });
  if (error && (error.code === "over_email_send_rate_limit" || error.status === 429)) {
    return { status: "error", message: "Too many requests. Please wait a few minutes and try again.", values };
  }
  if (error) console.error("[auth] resetPasswordForEmail failed:", error.code, error.message);
  // Always the same answer, so this form can't reveal which emails have accounts.
  return { status: "success", message: "If an account exists for that email, we have sent a password reset link. Check your inbox and spam folder." };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = validateNewPassword(formData);
  if (!parsed.ok) return { status: "error", message: "Please fix the highlighted fields.", fieldErrors: parsed.errors };
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "error", message: "This reset link has expired or was already used. Please request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { status: "error", message: "Choose a password you have not used before.", fieldErrors: { password: "Choose a different password." } };
    if (error.code === "weak_password") { const help = weakPasswordHelp(error); return { status: "error", message: help, fieldErrors: { password: help } }; }
    console.error("[auth] updateUser failed:", error.code, error.message);
    return GENERIC;
  }
  redirect("/dashboard");
}
