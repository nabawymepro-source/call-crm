"use client";

import { useActionState } from "react";
import { changePassword } from "@/server/actions/accounts";
import type { Dictionary } from "@/i18n/dictionaries";
import { TextField } from "@/components/TextField";
import { SubmitButton } from "@/components/SubmitButton";
import { panelStyles } from "@/components/ui/styles";

export function ChangePasswordForm({ t }: { t: Dictionary["account"] }) {
  const [state, action, pending] = useActionState(changePassword, undefined);

  return (
    <form action={action} className={`${panelStyles} flex flex-col gap-4 p-4`}>
      <TextField label={t.currentPassword} name="currentPassword" type="password" autoComplete="current-password" dir="ltr" required />
      <TextField
        label={t.newPassword}
        name="newPassword"
        type="password"
        autoComplete="new-password"
        dir="ltr"
        minLength={8}
        required
        hint={t.passwordHint}
      />
      <TextField label={t.confirmPassword} name="confirmPassword" type="password" autoComplete="new-password" dir="ltr" required />
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {t.errors[state.error]}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-good-ink">
          {t.saved}
        </p>
      )}
      <div>
        <SubmitButton pending={pending} label={t.save} pendingLabel={t.saving} />
      </div>
    </form>
  );
}
