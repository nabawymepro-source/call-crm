"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetStaffPassword, saveStaffMember } from "@/server/actions/accounts";
import type { Dictionary } from "@/i18n/dictionaries";
import { TextField } from "@/components/TextField";
import { SubmitButton } from "@/components/SubmitButton";
import { buttonStyles, fieldStyles, labelStyles, panelStyles } from "@/components/ui/styles";

type Person = { id: string; name: string; email: string; role: "MANAGER" | "STAFF" };
type Labels = { staff: Dictionary["staff"]; account: Dictionary["account"]; roles: Dictionary["roles"]; cancel: string };

export function EditStaffForm({ person, labels }: { person: Person; labels: Labels }) {
  const [state, action, pending] = useActionState(saveStaffMember.bind(null, person.id), undefined);
  const { staff, account, roles } = labels;

  return (
    <form action={action} className={`${panelStyles} flex flex-col gap-4 p-4`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={staff.name} name="name" defaultValue={person.name} required maxLength={120} />
        <TextField label={staff.email} name="email" type="email" dir="ltr" defaultValue={person.email} required />
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{staff.role}</span>
          <select name="role" defaultValue={person.role} className={fieldStyles}>
            <option value="STAFF">{roles.STAFF}</option>
            <option value="MANAGER">{roles.MANAGER}</option>
          </select>
        </label>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {account.errors[state.error]}
        </p>
      )}
      <div className="flex gap-2">
        <SubmitButton pending={pending} label={staff.save} pendingLabel={staff.saving} />
        <Link href="/staff" className={buttonStyles.secondary}>
          {labels.cancel}
        </Link>
      </div>
    </form>
  );
}

export function ResetPasswordForm({ personId, labels }: { personId: string; labels: Labels }) {
  const [state, action, pending] = useActionState(resetStaffPassword.bind(null, personId), undefined);
  const { staff, account } = labels;

  return (
    <form action={action} className={`${panelStyles} flex flex-col gap-3 p-4`}>
      <div>
        <h2 className="text-sm font-semibold">{staff.resetTitle}</h2>
        <p className="mt-0.5 text-sm text-ink-faint">{staff.resetHint}</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <TextField label={staff.password} name="password" type="password" autoComplete="new-password" dir="ltr" minLength={8} required />
        </div>
        <SubmitButton pending={pending} label={staff.reset} pendingLabel={staff.saving} />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {account.errors[state.error]}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-good-ink">
          {staff.resetDone}
        </p>
      )}
    </form>
  );
}
