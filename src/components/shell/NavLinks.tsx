"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, CalendarClock, House, Package, Plus, Search, Users } from "lucide-react";

export type NavLabels = {
  today: string;
  search: string;
  companies: string;
  followUps: string;
  activity: string;
  staff: string;
  products: string;
  logCall: string;
};

type Item = { href: string; label: string; icon: typeof House };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function mainItems(labels: NavLabels): Item[] {
  return [
    { href: "/", label: labels.today, icon: House },
    { href: "/companies", label: labels.companies, icon: Building2 },
    { href: "/follow-ups", label: labels.followUps, icon: CalendarClock },
  ];
}

function managerItems(labels: NavLabels): Item[] {
  return [
    { href: "/activity", label: labels.activity, icon: Activity },
    { href: "/staff", label: labels.staff, icon: Users },
    { href: "/products", label: labels.products, icon: Package },
  ];
}

export function SidebarNav({ labels, isManager }: { labels: NavLabels; isManager: boolean }) {
  const pathname = usePathname();
  const [today, ...rest] = mainItems(labels);
  const items = [
    today,
    { href: "/search", label: labels.search, icon: Search },
    ...rest,
    ...(isManager ? managerItems(labels) : []),
  ];

  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isActive(pathname, href) ? "bg-surface-muted text-ink" : "text-ink-soft hover:bg-surface-muted hover:text-ink"
          }`}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav({ labels }: { labels: NavLabels }) {
  const pathname = usePathname();
  const [today, companies, followUps] = mainItems(labels);
  const tab = ({ href, label, icon: Icon }: Item) => (
    <Link
      key={href}
      href={href}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
        isActive(pathname, href) ? "text-brand" : "text-ink-faint"
      }`}
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </Link>
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex items-stretch border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {tab(today)}
      {tab(companies)}
      <Link href="/calls/new" className="flex flex-1 flex-col items-center justify-center" aria-label={labels.logCall}>
        <span className="flex size-11 -translate-y-3 items-center justify-center rounded-full bg-brand text-brand-ink shadow-sm">
          <Plus className="size-6" aria-hidden />
        </span>
      </Link>
      {tab(followUps)}
    </nav>
  );
}
