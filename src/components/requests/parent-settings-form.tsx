"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/forms/auth-fields";
import { SelectField, TField, valueFrom } from "@/components/teacher/fields";
import { updateParentSettingsAction } from "@/lib/requests/actions";
import { initialFormState } from "@/lib/auth/types";
import { areaOptions } from "@/lib/reference";

export function ParentSettingsForm({ email, fullName, phone, area }: { email: string; fullName: string; phone: string; area: string }) {
  const [state, action] = useActionState(updateParentSettingsAction, initialFormState);
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
      <FormAlert state={state} />
      <TField id="s-name" name="fullName" label="Full name" autoComplete="name" defaultValue={valueFrom(v, "fullName", fullName)} error={fe.fullName} />
      <TField id="s-email" name="email" label="Email (login)" type="email" defaultValue={email} required={false} readOnly hint="This is your login email. It can’t be changed here." />
      <TField id="s-phone" name="phone" label="Mobile number (private)" type="tel" autoComplete="tel" defaultValue={valueFrom(v, "phone", phone)} error={fe.phone} hint="Used to pre-fill your requests. Never shown publicly." />
      <SelectField id="s-area" name="area" label="Area in Lahore (optional)" options={areaOptions} defaultValue={valueFrom(v, "area", area)} error={fe.area} placeholder="Not set" required={false} />
      <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
    </form>
  );
}
