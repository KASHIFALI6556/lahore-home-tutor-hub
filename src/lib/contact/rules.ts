/** Contact Us validation. Pure (no framework imports) so `npm test` can run it. */
export const CONTACT_TOPICS = ["Parent", "Tutor", "Other enquiry"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export type ContactInput = { name: unknown; email: unknown; topic: unknown; message: unknown; website?: unknown };
export type ContactResult =
  | { ok: true; data: { name: string; email: string; topic: ContactTopic; message: string } }
  | { ok: false; spam?: boolean; errors: Record<string, string> };

const str = (v: unknown) => String(v ?? "");

export function validateContactMessage(input: ContactInput): ContactResult {
  // Honeypot: real people never see or fill this hidden field, bots usually do.
  if (str(input.website).trim() !== "") return { ok: false, spam: true, errors: {} };

  const errors: Record<string, string> = {};
  const name = str(input.name).replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 100) errors.name = "Enter your name (2 to 100 characters).";
  const email = str(input.email).trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Enter a valid email address.";
  const topic = str(input.topic);
  if (!(CONTACT_TOPICS as readonly string[]).includes(topic)) errors.topic = "Choose who you are.";
  const message = str(input.message).trim();
  if (message.length < 10) errors.message = "Write at least 10 characters.";
  else if (message.length > 2000) errors.message = "Please keep your message under 2,000 characters.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { name, email, topic: topic as ContactTopic, message } };
}

/** Friendly text for the errors the database trigger raises. */
export function contactErrorMessage(dbMessage: string): string {
  if (dbMessage === "rate_limited") return "You have sent several messages recently. Please wait an hour and try again.";
  if (dbMessage === "busy") return "We are receiving a lot of messages right now. Please try again in a little while.";
  if (dbMessage === "duplicate") return "We already received this exact message. We will reply as soon as we can.";
  return "We could not send your message. Please try again in a moment.";
}
