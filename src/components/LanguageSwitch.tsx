"use client";

import { useTransition } from "react";
import { Languages } from "lucide-react";
import { setLocale } from "@/server/actions/auth";
import type { Locale } from "@/i18n/dictionaries";
import { buttonStyles } from "./ui/styles";

export function LanguageSwitch({ current, label }: { current: Locale; label: string }) {
  const [pending, startTransition] = useTransition();
  const next: Locale = current === "ar" ? "en" : "ar";

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => setLocale(next))}
      className={buttonStyles.ghost}
    >
      <Languages className="size-4" aria-hidden />
      {label}
    </button>
  );
}
