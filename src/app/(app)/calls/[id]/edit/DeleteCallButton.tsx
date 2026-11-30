"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { removeCall } from "@/server/actions/calls";
import { buttonStyles } from "@/components/ui/styles";

export function DeleteCallButton({ callId, label, confirmText }: { callId: string; label: string; confirmText: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm(confirmText)) startTransition(() => removeCall(callId));
      }}
      className={buttonStyles.danger}
    >
      <Trash2 className="size-4" aria-hidden />
      {label}
    </button>
  );
}
