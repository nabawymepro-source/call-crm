"use client";

import { useTransition } from "react";
import { endSessionForStaff } from "@/server/actions/attendance";
import { buttonStyles } from "@/components/ui/styles";

export function EndSessionButton({ userId, label }: { userId: string; label: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => endSessionForStaff(userId))}
      className={buttonStyles.ghost}
    >
      {label}
    </button>
  );
}
