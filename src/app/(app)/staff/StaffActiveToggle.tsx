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
      className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
    >
      {label}
    </button>
  );
}
