import Link from "next/link";
import { LogOut, Menu } from "lucide-react";
import { Role } from "@/generated/prisma/enums";
import { requireUser } from "@/server/session";
import { logout } from "@/server/actions/auth";
import { currentSession } from "@/server/data/attendance";
import { dueFollowUpCount } from "@/server/data/calls";
import { overduePaymentCount } from "@/server/data/deals";
import { getFormatters, getLocale, getT } from "@/i18n/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { BottomNav, SidebarNav } from "@/components/shell/NavLinks";
import { AppHeader } from "@/components/shell/AppHeader";
import { CommandMenu, CommandMenuSidebarItem } from "@/components/shell/CommandMenu";
import { DayStatus } from "@/components/shell/DayStatus";
import { DayToggle } from "@/components/shell/DayToggle";
import { buttonStyles } from "@/components/ui/styles";

function WorkspaceMark({ name }: { name: string }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded bg-ink text-[11px] font-semibold text-surface">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [user, t, locale] = await Promise.all([requireUser(), getT(), getLocale()]);
  const isManager = user.role === Role.MANAGER;
  const [session, fmt, dueFollowUps, overdue] = await Promise.all([
    currentSession(user.viewer),
    getFormatters(user.viewer.timeZone),
    dueFollowUpCount(user.viewer),
    overduePaymentCount(user.viewer),
  ]);
  const badge = (count: number) => (count === 0 ? "" : count > 99 ? `${fmt.number(99)}+` : fmt.number(count));
  const badges = { "/follow-ups": badge(dueFollowUps), "/deals": badge(overdue) };
  const since = session ? fmt.time(session.startedAt) : null;

  const account = (
    <div className="flex flex-col gap-2 px-2">
      <div className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-soft-ink">
          {user.name.trim().charAt(0)}
        </span>
        <div className="min-w-0">
          <Link href="/account" className="block truncate text-sm font-medium hover:underline" title={t.nav.account}>
            {user.name}
          </Link>
          <DayStatus since={since} t={t.attendance} />
        </div>
      </div>
      <DayToggle active={Boolean(session)} startLabel={t.attendance.startDay} endLabel={t.attendance.endDay} />
    </div>
  );

  const preferences = (
    <div className="flex flex-col gap-0.5 [&>*]:h-7 [&>*]:justify-start [&>*]:px-2">
      <LanguageSwitch current={locale} label={t.nav.language} />
      <ThemeSwitch lightLabel={t.nav.themeLight} darkLabel={t.nav.themeDark} />
      <form action={logout} className="contents">
        <button type="submit" className={`${buttonStyles.ghost} h-7 justify-start px-2`}>
          <LogOut className="rtl:-scale-x-100" aria-hidden />
          {t.nav.signOut}
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface md:flex md:h-screen md:overflow-hidden md:bg-canvas">
      <aside className="hidden w-[220px] shrink-0 flex-col gap-4 px-2 py-3 md:flex">
        <Link href="/" className="flex h-7 items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-surface-hover">
          <WorkspaceMark name={user.tenant.name} />
          <span className="truncate">{user.tenant.name}</span>
        </Link>
        <CommandMenuSidebarItem label={t.nav.commandMenu} />
        <SidebarNav labels={t.nav} isManager={isManager} manageLabel={t.nav.manage} badges={badges} />
        <div className="mt-auto flex flex-col gap-3">
          {account}
          {preferences}
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-line bg-surface px-3 md:hidden">
        <Link href="/" className="flex items-center gap-2 text-sm font-medium">
          <WorkspaceMark name={user.tenant.name} />
          <span className="flex flex-col leading-tight">
            {user.tenant.name}
            <DayStatus since={since} t={t.attendance} />
          </span>
        </Link>
        <details className="relative">
          <summary className={`${buttonStyles.ghost} list-none px-2 [&::-webkit-details-marker]:hidden`} aria-label={t.nav.more}>
            <Menu aria-hidden />
          </summary>
          <div className="absolute end-0 top-full z-30 mt-1 flex w-60 flex-col gap-2 rounded-lg border border-line bg-surface p-2 shadow-strong">
            {account}
            <div className="flex flex-col gap-0.5 border-t border-line pt-2 [&>*]:h-7 [&>*]:justify-start [&>*]:px-2">
              <Link href="/companies" className={buttonStyles.ghost}>
                {t.nav.companies}
              </Link>
              <Link href="/deals" className={buttonStyles.ghost}>
                {t.nav.deals}
                {badges["/deals"] && <span className="ms-auto text-xs text-bad-ink tabular-nums">{badges["/deals"]}</span>}
              </Link>
            </div>
            {isManager && (
              <div className="flex flex-col gap-0.5 border-t border-line pt-2 [&>*]:h-7 [&>*]:justify-start [&>*]:px-2">
                <Link href="/dashboard" className={buttonStyles.ghost}>
                  {t.nav.dashboard}
                </Link>
                <Link href="/activity" className={buttonStyles.ghost}>
                  {t.nav.activity}
                </Link>
                <Link href="/staff" className={buttonStyles.ghost}>
                  {t.nav.staff}
                </Link>
                <Link href="/products" className={buttonStyles.ghost}>
                  {t.nav.products}
                </Link>
                <Link href="/import" className={buttonStyles.ghost}>
                  {t.nav.import}
                </Link>
                <Link href="/history" className={buttonStyles.ghost}>
                  {t.nav.history}
                </Link>
              </div>
            )}
            <div className="border-t border-line pt-2">{preferences}</div>
          </div>
        </details>
      </header>

      <div className="flex min-w-0 flex-1 flex-col md:my-2 md:me-2 md:overflow-hidden md:rounded-lg md:border md:border-line md:bg-surface">
        <div className="hidden md:block">
          <AppHeader labels={t.nav} isManager={isManager} commandLabel={t.nav.commandMenu} />
        </div>
        <main className="flex-1 bg-surface px-4 pt-5 pb-24 md:overflow-y-auto md:px-6 md:py-5">{children}</main>
      </div>

      <BottomNav labels={t.nav} badges={badges} />
      <CommandMenu labels={t.command} nav={t.nav} isManager={isManager} />
    </div>
  );
}
