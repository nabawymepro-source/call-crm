"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, CalendarClock, ChartColumn, House, Package, Plus, Search, Users } from "lucide-react";

export type NavLabels = {
  today: string;
  search: string;
  companies: string;
  followUps: string;
  dashboard: string;
  activity: string;
  staff: string;
  products: string;
  logCall: string;
};

export type NavItem = { href: string; label: string; icon: typeof House };

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function navItems(labels: NavLabels, isManager: boolean): { main: NavItem[]; manage: NavItem[] } {
  return {
    main: [
      { href: "/", label: labels.today, icon: House },
      { href: "/search", label: labels.search, icon: Search },
      { href: "/companies", label: labels.companies, icon: Building2 },
      { href: "/follow-ups", label: labels.followUps, icon: CalendarClock },
    ],
    manage: isManager
      ? [
          { href: "/dashboard", label: labels.dashboard, icon: ChartColumn },
          { href: "/activity", label: labels.activity, icon: Activity },
          { href: "/staff", label: labels.staff, icon: Users },
          { href: "/products", label: labels.products, icon: Package },
        ]
      : [],
  };
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={`flex h-7 items-center gap-2 rounded-md px-2 text-sm transition-colors ${
        active ? "bg-surface-hover font-medium text-ink" : "text-ink-soft hover:bg-surface-hover"
      }`}
    >
      <Icon className="size-4 stroke-[1.6]" aria-hidden />
      {item.label}
    </Link>
  );
}

export function SidebarNav({ labels, isManager, manageLabel }: { labels: NavLabels; isManager: boolean; manageLabel: string }) {
  const pathname = usePathname();
  const { main, manage } = navItems(labels, isManager);

  return (
    <nav className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        {main.map((item) => (
          <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}
      </div>
      {manage.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <p className="px-2 pb-1 text-xs font-semibold text-ink-faint">{manageLabel}</p>
          {manage.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
        </div>
      )}
    </nav>
  );
}

export function BottomNav({ labels }: { labels: NavLabels }) {
  const pathname = usePathname();
  const [today, search, companies, followUps] = navItems(labels, false).main;
  const tab = ({ href, label, icon: Icon }: NavItem) => (
    <Link
      key={href}
      href={href}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
        isActive(pathname, href) ? "text-ink" : "text-ink-faint"
      }`}
    >
      <Icon className="size-5 stroke-[1.6]" aria-hidden />
      {label}
    </Link>
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex items-stretch border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {tab(today)}
      {tab(search)}
      <Link href="/calls/new" className="flex flex-1 items-center justify-center" aria-label={labels.logCall}>
        <span className="flex size-9 items-center justify-center rounded-lg bg-brand text-brand-ink">
          <Plus className="size-5" aria-hidden />
        </span>
      </Link>
      {tab(companies)}
      {tab(followUps)}
    </nav>
  );
}
