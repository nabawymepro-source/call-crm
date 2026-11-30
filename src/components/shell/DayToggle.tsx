"use client";

import { useTransition } from "react";
import { LogIn, LogOut } from "lucide-react";
import { endMyDay, startMyDay } from "@/server/actions/attendance";
import { buttonStyles } from "@/components/ui/styles";

export function DayToggle({ active, startLabel, endLabel }: { active: boolean; startLabel: string; endLabel: string }) {
  const [pending, startTransition] = useTransition();
  const Icon = active ? LogOut : LogIn;

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => (active ? endMyDay() : startMyDay()))}
      className={`${active ? buttonStyles.secondary : buttonStyles.primary} w-full`}
    >
      <Icon className="size-4 rtl:-scale-x-100" aria-hidden />
      {active ? endLabel : startLabel}
    </button>
  );
}
