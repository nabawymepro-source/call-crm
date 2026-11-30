"use client";

import { useTransition } from "react";
import { setProductActive } from "@/server/actions/products";
import { smallButtonStyles } from "@/components/ui/styles";

export function ProductActiveToggle({ productId, active, label }: { productId: string; active: boolean; label: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => setProductActive(productId, !active))}
      className={smallButtonStyles.ghost}
    >
      {label}
    </button>
  );
}
