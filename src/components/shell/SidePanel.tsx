"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Maximize2, PanelRightClose } from "lucide-react";
import { smallButtonStyles } from "@/components/ui/styles";

type Props = {
  closeHref: string;
  openHref?: string;
  title: ReactNode;
  closeLabel: string;
  openLabel?: string;
  children: ReactNode;
};

export function SidePanel({ closeHref, openHref, title, closeLabel, openLabel, children }: Props) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.replace(closeHref, { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeHref, router]);

  return (
    <aside className="fixed inset-0 z-30 flex flex-col bg-surface md:inset-y-2 md:start-auto md:end-2 md:w-[400px] md:rounded-lg md:border md:border-line md:shadow-strong">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
        <Link href={closeHref} replace scroll={false} className={smallButtonStyles.ghost} aria-label={closeLabel}>
          <PanelRightClose className="rtl:-scale-x-100" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</div>
        {openHref && (
          <Link href={openHref} className={smallButtonStyles.secondary}>
            <Maximize2 aria-hidden />
            {openLabel}
          </Link>
        )}
      </header>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </aside>
  );
}
