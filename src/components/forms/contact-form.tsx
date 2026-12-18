"use client";

import { useActionState } from "react";
import { Field, FormAlert, SubmitButton, TextField, inputClass } from "@/components/forms/auth-fields";
import { initialFormState } from "@/lib/auth/types";
import { submitContactAction } from "@/lib/contact/actions";
import { CONTACT_TOPICS } from "@/lib/contact/rules";

export function ContactForm() {
  const [state, action] = useActionState(submitContactAction, initialFormState);
  const v = state.values;
  const fe = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <div id="contact-form" role="status" className="rounded-2xl border border-line bg-white p-6 shadow-card">
        <h2 className="text-2xl">Message sent</h2>
        <p className="mt-2 text-muted">{state.message}</p>
      </div>
    );
  }

  return (
    <form id="contact-form" action={action} className="scroll-mt-24 space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
      <h2 className="text-2xl">Send us a message</h2>
      <FormAlert state={state} />
      <TextField id="c-name" name="name" label="Your name" autoComplete="name" defaultValue={v?.name} error={fe.name} />
      <TextField id="c-email" name="email" label="Email" type="email" autoComplete="email" defaultValue={v?.email} error={fe.email} hint="We reply to this address. It is never shown publicly." />
      <Field id="c-topic" label="I am a" error={fe.topic}>
        <select id="c-topic" name="topic" required defaultValue={v?.topic ?? ""} className={inputClass} aria-invalid={fe.topic ? true : undefined}>
          <option value="" disabled>Choose one</option>
          {CONTACT_TOPICS.map((t) => <option key={t} value={t}>{t === "Parent" ? "Parent" : t === "Tutor" ? "Tutor" : "Other enquiry"}</option>)}
        </select>
      </Field>
      <Field id="c-message" label="Message" error={fe.message} hint="Please do not send CNIC numbers, documents or home addresses here.">
        <textarea id="c-message" name="message" rows={6} required minLength={10} maxLength={2000} defaultValue={v?.message}
          aria-invalid={fe.message ? true : undefined} aria-describedby="c-message-msg" className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base text-ink" />
      </Field>
      {/* Honeypot: hidden from people and screen readers. Bots tend to fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Leave this field empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <SubmitButton pendingLabel="Sending…">Send message</SubmitButton>
    </form>
  );
}
