/**
 * Pure validation helpers for the auth forms. No framework or Supabase imports,
 * so they can be unit tested with `npm test`.
 * The browser is never trusted: server actions call these again.
 */
import type { SignupRole } from "./types.ts";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72; // bcrypt (used by Supabase Auth) ignores bytes beyond 72

export const normalizeEmail = (v: unknown): string => String(v ?? "").trim().toLowerCase();

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Collapses repeated spaces and trims. */
export const cleanName = (v: unknown): string => String(v ?? "").replace(/\s+/g, " ").trim();

export function isValidFullName(name: string): boolean {
  return /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{1,99}$/u.test(name);
}

/**
 * Accepts Pakistani mobile numbers typed the usual ways and returns +923XXXXXXXXX,
 * or null if it is not a valid mobile number.
 *   0300 1234567, 0300-1234567, 03001234567, 923001234567, +92 300 1234567
 */
export function normalizePkMobile(v: unknown): string | null {
  const raw = String(v ?? "").trim();
  if (!/^[+\d\s()-]+$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");
  const m = /^(?:92|0)?(3\d{9})$/.exec(digits);
  return m ? `+92${m[1]}` : null;
}

export function validatePassword(pw: string): string | null {
  if (pw.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (pw.length > MAX_PASSWORD_LENGTH) return `Use ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Include at least one letter and one number.";
  return null;
}

/**
 * Only allow redirects to a path on this site. Blocks "//evil.com", "https://...",
 * "/\evil.com" and control characters, so a crafted ?next= can't send people elsewhere.
 */
export function safeNextPath(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  return next;
}

export type Errors = Record<string, string>;
export type Result<T> = { ok: true; data: T } | { ok: false; errors: Errors };

const text = (f: FormData | Record<string, unknown>, k: string): string =>
  String(f instanceof FormData ? (f.get(k) ?? "") : (f[k] ?? ""));

export type RegistrationInput = {
  role: SignupRole;
  fullName: string;
  email: string;
  phone: string; // normalised +92...
  area: string; // "" or a known area id
  password: string;
};

export function validateRegistration(
  form: FormData | Record<string, unknown>,
  knownAreaIds: readonly string[],
): Result<RegistrationInput> {
  const errors: Errors = {};
  const roleRaw = text(form, "role");
  const role: SignupRole | null = roleRaw === "parent" || roleRaw === "teacher" ? roleRaw : null;
  if (!role) errors.role = "Choose whether you are a parent or a tutor.";

  const fullName = cleanName(text(form, "fullName"));
  if (!isValidFullName(fullName)) errors.fullName = "Enter your full name (letters only, at least 2 characters).";

  const email = normalizeEmail(text(form, "email"));
  if (!isValidEmail(email)) errors.email = "Enter a valid email address.";

  const phone = normalizePkMobile(text(form, "phone"));
  if (!phone) errors.phone = "Enter a Pakistani mobile number, for example 0300 1234567.";

  const area = text(form, "area").trim();
  if (area && !knownAreaIds.includes(area)) errors.area = "Choose an area from the list.";

  const password = text(form, "password");
  const pwErr = validatePassword(password);
  if (pwErr) errors.password = pwErr;
  else if (password !== text(form, "confirmPassword")) errors.confirmPassword = "The two passwords do not match.";

  if (text(form, "terms") !== "on") errors.terms = "You must accept the Terms and Privacy policy to register.";

  if (Object.keys(errors).length || !role || !phone) return { ok: false, errors };
  return { ok: true, data: { role, fullName, email, phone, area, password } };
}

export function validateLogin(form: FormData | Record<string, unknown>): Result<{ email: string; password: string }> {
  const errors: Errors = {};
  const email = normalizeEmail(text(form, "email"));
  if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
  const password = text(form, "password");
  if (!password) errors.password = "Enter your password.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { email, password } };
}

export function validateEmailOnly(form: FormData | Record<string, unknown>): Result<{ email: string }> {
  const email = normalizeEmail(text(form, "email"));
  return isValidEmail(email) ? { ok: true, data: { email } } : { ok: false, errors: { email: "Enter a valid email address." } };
}

export function validateNewPassword(form: FormData | Record<string, unknown>): Result<{ password: string }> {
  const errors: Errors = {};
  const password = text(form, "password");
  const pwErr = validatePassword(password);
  if (pwErr) errors.password = pwErr;
  else if (password !== text(form, "confirmPassword")) errors.confirmPassword = "The two passwords do not match.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { password } };
}
