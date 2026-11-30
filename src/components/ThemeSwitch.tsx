"use client";

import { useTransition } from "react";
import { Moon, Sun } from "lucide-react";
import { setTheme } from "@/server/actions/auth";
import { buttonStyles } from "./ui/styles";

export function ThemeSwitch({ lightLabel, darkLabel }: { lightLabel: string; darkLabel: string }) {
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    startTransition(() => setTheme(next));
  }

  return (
    <button type="button" onClick={toggle} disabled={pending} className={buttonStyles.ghost}>
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
      <span className="dark:hidden">{darkLabel}</span>
      <span className="hidden dark:inline">{lightLabel}</span>
    </button>
  );
}
