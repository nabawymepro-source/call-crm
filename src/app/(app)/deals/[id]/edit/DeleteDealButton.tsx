"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { removeDeal, type DealFormState } from "@/server/actions/deals";
import type { Dictionary } from "@/i18n/dictionaries";
import { buttonStyles } from "@/components/ui/styles";

export function DeleteDealButton({ dealId, labels }: { dealId: string; labels: Dictionary["deals"] }) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<DealFormState>(undefined);

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (window.confirm(labels.deleteConfirm)) startTransition(async () => setState(await removeDeal(dealId)));
        }}
        className={`${buttonStyles.danger} self-start`}
      >
        <Trash2 aria-hidden />
        {labels.delete}
      </button>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {labels.errors[state.error]}
        </p>
      )}
    </div>
  );
}
