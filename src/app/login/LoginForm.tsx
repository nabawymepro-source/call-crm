"use client";

import { useActionState } from "react";
import { login } from "@/server/actions/auth";
import type { Dictionary } from "@/i18n/dictionaries";
import { TextField } from "@/components/TextField";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm({ t }: { t: Dictionary["login"] }) {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <TextField label={t.email} name="email" type="email" autoComplete="email" dir="ltr" required />
      <TextField label={t.password} name="password" type="password" autoComplete="current-password" dir="ltr" required />
      {state?.error && (
        <p role="alert" className="text-sm text-bad-ink">
          {t[state.error]}
        </p>
      )}
      <SubmitButton pending={pending} label={t.submit} pendingLabel={t.submitting} />
    </form>
  );
}
