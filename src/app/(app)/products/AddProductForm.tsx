"use client";

import { useActionState } from "react";
import { addProduct } from "@/server/actions/products";
import type { Dictionary } from "@/i18n/dictionaries";
import { SubmitButton } from "@/components/SubmitButton";
import { fieldStyles } from "@/components/ui/styles";

export function AddProductForm({ t }: { t: Dictionary["products"] }) {
  const [state, action, pending] = useActionState(addProduct, undefined);

  return (
    <form action={action} className="flex flex-col gap-2 border-t border-line p-4">
      <div className="flex items-center gap-2">
        <input
          type="color"
          name="color"
          defaultValue="#1d9e75"
          aria-label={t.color}
          className="h-10 w-12 cursor-pointer rounded-lg border border-line-strong bg-surface p-1"
        />
        <input name="name" placeholder={t.name} required maxLength={60} className={`${fieldStyles} flex-1`} />
        <SubmitButton pending={pending} label={t.add} pendingLabel={t.adding} />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-bad-ink">
          {t[state.error]}
        </p>
      )}
    </form>
  );
}
