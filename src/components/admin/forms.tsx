"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/forms/auth-fields";
import { TField, TextAreaField, valueFrom } from "@/components/teacher/fields";
import { adminRequestAction, setAccountStatusAction, updateAdminSettingsAction } from "@/lib/admin/actions";
import { ADMIN_ACTION_INFO, ADMIN_REQUEST_ACTIONS, type AccountStatus, type AdminRequestStatus, type AdminRole } from "@/lib/admin/rules";
import { initialFormState } from "@/lib/auth/types";
import { ConfirmSubmit } from "./confirm-submit";

// ------------------------------------------------------------------ suspend / reactivate
export function AccountStatusForm({ userId, role, status, name, isSelf }: { userId: string; role: AdminRole; status: AccountStatus; name: string; isSelf: boolean }) {
  const [state, action] = useActionState(setAccountStatusAction, initialFormState);
  if (isSelf) return <p className="text-muted">This is your own account. You cannot suspend yourself.</p>;
  if (role === "admin") return <p className="text-muted">Administrator accounts can only be changed by the project owner in the Supabase SQL Editor (see <code>supabase/manual-admin-tasks.sql</code>).</p>;
  const suspending = status === "active";
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="targetRole" value={role} />
      <FormAlert state={state} />
      <TextAreaField id="acct-reason" name="reason" rows={3} maxLength={500} required={suspending}
        label={suspending ? "Reason for suspending" : "Note (optional)"}
        defaultValue={valueFrom(state.values, "reason", "")} error={state.fieldErrors?.reason}
        hint={suspending ? "10 to 500 characters. The person sees this reason when they log in, and it is saved in the activity log." : "Saved in the activity log."} />
      {suspending ? (
        <ConfirmSubmit name="status" value="suspended" label="Suspend account" variant="dark" danger
          title={`Suspend ${name}?`}
          body={role === "teacher"
            ? "They will be removed from public listings and matching, their open responses will be withdrawn, and any parent who selected them (not yet confirmed) will be asked to choose again. Confirmed arrangements are not changed. They will not be able to make any changes until reactivated."
            : "Their open requests will be hidden from tutors and they will not be able to make any changes until reactivated. Their data is kept."} />
      ) : (
        <ConfirmSubmit name="status" value="active" label="Reactivate account" variant="primary"
          title={`Reactivate ${name}?`}
          body={role === "teacher" ? "They will be able to log in and work normally again. If their verification is approved, they will appear in public listings again." : "They will be able to log in and work normally again."} />
      )}
    </form>
  );
}

// ------------------------------------------------------------------ request decisions
export function RequestActionsForm({ requestId, status }: { requestId: string; status: AdminRequestStatus }) {
  const [state, action] = useActionState(adminRequestAction, initialFormState);
  const actions = ADMIN_REQUEST_ACTIONS[status];
  if (actions.length === 0) return <p className="text-muted">No admin actions are possible for a request in this status.</p>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="requestId" value={requestId} />
      <FormAlert state={state} />
      <TextAreaField id="req-note" name="note" rows={3} maxLength={500} label="Reason / note"
        defaultValue={valueFrom(state.values, "note", "")} error={state.fieldErrors?.note}
        hint="Required to confirm, reset or cancel (at least 10 characters). Saved in the request history and the activity log. Parents and tutors do not see it." />
      <div className="flex flex-wrap gap-3">
        {actions.map((a) => (
          <ConfirmSubmit key={a} name="action" value={a} label={ADMIN_ACTION_INFO[a].label} title={ADMIN_ACTION_INFO[a].label}
            body={ADMIN_ACTION_INFO[a].confirm} variant={a === "cancel" ? "dark" : a === "confirm" || a === "complete" ? "primary" : "outline"} danger={a === "cancel"} />
        ))}
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ the admin's own profile
export function AdminSettingsForm({ email, fullName, phone }: { email: string; fullName: string; phone: string }) {
  const [state, action] = useActionState(updateAdminSettingsAction, initialFormState);
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5">
      <FormAlert state={state} />
      <TField id="as-name" name="fullName" label="Full name" autoComplete="name" defaultValue={valueFrom(v, "fullName", fullName)} error={fe.fullName} />
      <TField id="as-email" name="email" label="Email (login)" type="email" defaultValue={email} required={false} readOnly hint="Your login email cannot be changed here." />
      <TField id="as-phone" name="phone" label="Mobile number (optional, private)" type="tel" autoComplete="tel" required={false} defaultValue={valueFrom(v, "phone", phone)} error={fe.phone} />
      <div className="max-w-xs"><SubmitButton pendingLabel="Saving…">Save changes</SubmitButton></div>
    </form>
  );
}
