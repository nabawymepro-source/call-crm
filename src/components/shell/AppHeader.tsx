"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { buttonStyles } from "@/components/ui/styles";
import { isActive, navItems, type NavLabels } from "./NavLinks";
import { CommandMenuButton } from "./CommandMenu";

type Props = {
  labels: NavLabels & { newCall: string; editCall: string; account: string };
  isManager: boolean;
  commandLabel: string;
};

function crumbs(pathname: string, labels: Props["labels"], isManager: boolean) {
  const { main, manage } = navItems(labels, isManager);
  const section = [...main, ...manage].filter((i) => i.href !== "/").find((i) => isActive(pathname, i.href));
  if (pathname === "/calls/new") return { section: null, page: labels.newCall };
  if (pathname === "/account") return { section: null, page: labels.account };
  if (pathname.startsWith("/calls/")) return { section: null, page: labels.editCall };
  if (section && pathname !== section.href) return { section, page: null };
  return { section: section ?? main[0], page: null };
}

export function AppHeader({ labels, isManager, commandLabel }: Props) {
  const pathname = usePathname();
  const { section, page } = crumbs(pathname, labels, isManager);
  const Icon = section?.icon;

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
      <nav className="flex min-w-0 flex-1 items-center gap-1 text-sm">
        {section && (
          <Link
            href={section.href}
            className={`flex h-7 items-center gap-1.5 rounded-md px-1.5 hover:bg-surface-hover ${
              page || pathname !== section.href ? "text-ink-faint" : "font-medium text-ink"
            }`}
          >
            {Icon && <Icon className="size-4 stroke-[1.6]" aria-hidden />}
            {section.label}
          </Link>
        )}
        {section && page && <ChevronRight className="size-3.5 text-ink-light rtl:rotate-180" aria-hidden />}
        {page && <span className="truncate px-1.5 font-medium text-ink">{page}</span>}
      </nav>
      <div className="hidden items-center gap-2 md:flex">
        {pathname !== "/calls/new" && (
          <Link href="/calls/new" className={buttonStyles.primary}>
            <Plus aria-hidden />
            {labels.logCall}
          </Link>
        )}
        <CommandMenuButton label={commandLabel} />
      </div>
    </header>
  );
}
