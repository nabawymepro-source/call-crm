"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Building2, CalendarClock, ChartColumn, FileUp, Handshake, History, House, ListChecks, Package, Plus, Search, Users } from "lucide-react";

export type NavLabels = {
  today: string;
  callList: string;
  search: string;
  companies: string;
  followUps: string;
  deals: string;
  dashboard: string;
  activity: string;
  staff: string;
  products: string;
  import: string;
  history: string;
  logCall: string;
};

export type NavItem = { href: string; label: string; icon: typeof House };
export type NavBadges = Record<string, string>;

function Badge({ count }: { count: string | undefined }) {
  if (!count) return null;
  return (
    <span className="ms-auto min-w-5 rounded-full bg-warn-soft px-1.5 text-center text-xs font-medium text-warn-ink tabular-nums">
      {count}
    </span>
  );
}

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function navItems(labels: NavLabels, isManager: boolean): { main: NavItem[]; manage: NavItem[] } {
  return {
    main: [
      { href: "/", label: labels.today, icon: House },
      { href: "/call-list", label: labels.callList, icon: ListChecks },
      { href: "/search", label: labels.search, icon: Search },
      { href: "/companies", label: labels.companies, icon: Building2 },
      { href: "/follow-ups", label: labels.followUps, icon: CalendarClock },
      { href: "/deals", label: labels.deals, icon: Handshake },
    ],
    manage: isManager
      ? [
          { href: "/dashboard", label: labels.dashboard, icon: ChartColumn },
          { href: "/activity", label: labels.activity, icon: Activity },
          { href: "/staff", label: labels.staff, icon: Users },
          { href: "/products", label: labels.products, icon: Package },
          { href: "/import", label: labels.import, icon: FileUp },
          { href: "/history", label: labels.history, icon: History },
        ]
      : [],
  };
}

function SidebarLink({ item, active, badge }: { item: NavItem; active: boolean; badge?: string }) {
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
      <Badge count={badge} />
    </Link>
  );
}

type SidebarProps = { labels: NavLabels; isManager: boolean; manageLabel: string; badges?: NavBadges };

export function SidebarNav({ labels, isManager, manageLabel, badges = {} }: SidebarProps) {
  const pathname = usePathname();
  const { main, manage } = navItems(labels, isManager);

  return (
    <nav className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        {main.map((item) => (
          <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} badge={badges[item.href]} />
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

export function BottomNav({ labels, badges = {} }: { labels: NavLabels; badges?: NavBadges }) {
  const pathname = usePathname();
  const [today, callList, search, , followUps] = navItems(labels, false).main;
  const tab = ({ href, label, icon: Icon }: NavItem) => (
    <Link
      key={href}
      href={href}
      className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
        isActive(pathname, href) ? "text-ink" : "text-ink-faint"
      }`}
    >
      <Icon className="size-5 stroke-[1.6]" aria-hidden />
      {label}
      {badges[href] ? (
        <span className="absolute top-1 start-[calc(50%+6px)] min-w-4 rounded-full bg-warn-ink px-1 text-[10px] leading-4 text-surface tabular-nums">
          {badges[href]}
        </span>
      ) : null}
    </Link>
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex items-stretch border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {tab(today)}
      {tab(callList)}
      <Link href="/calls/new" className="flex flex-1 items-center justify-center" aria-label={labels.logCall}>
        <span className="flex size-9 items-center justify-center rounded-lg bg-brand text-brand-ink">
          <Plus className="size-5" aria-hidden />
        </span>
      </Link>
      {tab(search)}
      {tab(followUps)}
    </nav>
  );
}
