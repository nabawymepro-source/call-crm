"use client";

import { useTransition } from "react";
import { Check } from "lucide-react";
import { toggleFollowUp } from "@/server/actions/calls";
import { buttonStyles } from "@/components/ui/styles";

export function FollowUpDoneButton({ callId, label }: { callId: string; label: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => toggleFollowUp(callId, true))}
      className={buttonStyles.secondary}
    >
      <Check className="size-4" aria-hidden />
      {label}
    </button>
  );
}
