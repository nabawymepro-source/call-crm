"use client";

import { useActionState } from "react";
import { addStaff } from "@/server/actions/staff";
import type { Dictionary } from "@/i18n/dictionaries";
import { TextField } from "@/components/TextField";
import { SubmitButton } from "@/components/SubmitButton";

type Props = { t: Dictionary["staff"]; roles: Dictionary["roles"] };

export function AddStaffForm({ t, roles }: Props) {
  const [state, action, pending] = useActionState(addStaff, undefined);

  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold">{t.addTitle}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t.name} name="name" required maxLength={120} />
        <TextField label={t.email} name="email" type="email" dir="ltr" required />
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-slate-700">{t.role}</span>
          <select
            name="role"
            defaultValue="STAFF"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-brand-600"
          >
            <option value="STAFF">{roles.STAFF}</option>
            <option value="MANAGER">{roles.MANAGER}</option>
          </select>
        </label>
        <TextField
          label={t.password}
          name="password"
          type="password"
          autoComplete="new-password"
          dir="ltr"
          minLength={8}
          required
          hint={t.passwordHint}
        />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-700">
          {t[state.error]}
        </p>
      )}
      {state?.ok && <p className="text-sm text-brand-700">{t.added}</p>}
      <div>
        <SubmitButton pending={pending} label={t.add} pendingLabel={t.adding} />
      </div>
    </form>
  );
}
