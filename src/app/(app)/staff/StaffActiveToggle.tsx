"use client";

import { useTransition } from "react";
import { setStaffActive } from "@/server/actions/staff";
import { smallButtonStyles } from "@/components/ui/styles";

export function StaffActiveToggle({ userId, active, label }: { userId: string; active: boolean; label: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => setStaffActive(userId, !active))}
      className={smallButtonStyles.secondary}
    >
      {label}
    </button>
  );
}
