"use client";

import { useTransition } from "react";
import { setStaffActive } from "@/server/actions/staff";

export function StaffActiveToggle({ userId, active, label }: { userId: string; active: boolean; label: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => setStaffActive(userId, !active))}
      className="rounded-md border border-line-strong px-3 py-1 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
    >
      {label}
    </button>
  );
}
