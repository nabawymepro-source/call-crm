"use client";

import { useActionState, useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { updateProduct } from "@/server/actions/products";
import type { Dictionary } from "@/i18n/dictionaries";
import { SubmitButton } from "@/components/SubmitButton";
import { buttonStyles, fieldStyles, smallButtonStyles } from "@/components/ui/styles";
import { ProductActiveToggle } from "./ProductActiveToggle";

type Product = { id: string; name: string; color: string; active: boolean };

export function ProductRow({ product, t }: { product: Product; t: Dictionary["products"] }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(updateProduct.bind(null, product.id), undefined);

  useEffect(() => {
    if (state?.ok) setEditing(false);
  }, [state]);

  if (editing) {
    return (
      <li className="px-3 py-2">
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            name="color"
            defaultValue={product.color}
            aria-label={t.color}
            className="h-8 w-10 cursor-pointer rounded-lg border border-line bg-surface p-0.5"
          />
          <input name="name" defaultValue={product.name} aria-label={t.name} required maxLength={60} className={`${fieldStyles} flex-1`} />
          <SubmitButton pending={pending} label={t.save} pendingLabel={t.adding} />
          <button type="button" onClick={() => setEditing(false)} className={buttonStyles.secondary}>
            {t.cancel}
          </button>
        </form>
        {state?.error && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {t[state.error]}
          </p>
        )}
      </li>
    );
  }

  return (
    <li className={`flex h-10 items-center gap-2 px-3 ${product.active ? "" : "text-ink-light"}`}>
      <span className="size-2.5 rounded-full" style={{ backgroundColor: product.color }} />
      <span className="flex-1 text-sm">{product.name}</span>
      {!product.active && <span className="text-xs text-ink-faint">{t.hidden}</span>}
      <button type="button" onClick={() => setEditing(true)} className={smallButtonStyles.ghost} aria-label={t.edit}>
        <Pencil aria-hidden />
      </button>
      <ProductActiveToggle productId={product.id} active={product.active} label={product.active ? t.hide : t.show} />
    </li>
  );
}
