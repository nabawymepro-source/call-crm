"use client";

import { useTransition } from "react";
import { setLocale } from "@/server/actions/auth";
import type { Locale } from "@/i18n/dictionaries";

export function LanguageSwitch({ current, label }: { current: Locale; label: string }) {
  const [pending, startTransition] = useTransition();
  const next: Locale = current === "ar" ? "en" : "ar";

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => setLocale(next))}
      className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
    >
      {label}
    </button>
  );
}
