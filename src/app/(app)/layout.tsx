import Link from "next/link";
import { LogOut, Menu, Plus } from "lucide-react";
import { Role } from "@/generated/prisma/enums";
import { requireUser } from "@/server/session";
import { logout } from "@/server/actions/auth";
import { getLocale, getT } from "@/i18n/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { BottomNav, SidebarNav } from "@/components/shell/NavLinks";
import { buttonStyles } from "@/components/ui/styles";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [user, t, locale] = await Promise.all([requireUser(), getT(), getLocale()]);
  const isManager = user.role === Role.MANAGER;

  const preferences = (
    <>
      <LanguageSwitch current={locale} label={t.nav.language} />
      <ThemeSwitch lightLabel={t.nav.themeLight} darkLabel={t.nav.themeDark} />
      <form action={logout}>
        <button type="submit" className={`${buttonStyles.ghost} w-full justify-start`}>
          <LogOut className="size-4 rtl:-scale-x-100" aria-hidden />
          {t.nav.signOut}
        </button>
      </form>
    </>
  );

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-e border-line bg-surface px-3 py-5 md:flex">
        <Link href="/" className="px-3 text-base font-semibold text-brand">
          {user.tenant.name}
        </Link>
        <Link href="/calls/new" className={buttonStyles.primary}>
          <Plus className="size-4" aria-hidden />
          {t.nav.logCall}
        </Link>
        <SidebarNav labels={t.nav} isManager={isManager} />
        <div className="mt-auto flex flex-col gap-0.5 border-t border-line pt-4">
          <div className="px-3 pb-2">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-ink-faint">{t.roles[user.role]}</p>
          </div>
          <div className="flex flex-col items-stretch [&>*]:justify-start">{preferences}</div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/" className="font-semibold text-brand">
          {user.tenant.name}
        </Link>
        <details className="group relative">
          <summary className={`${buttonStyles.ghost} list-none [&::-webkit-details-marker]:hidden`} aria-label={t.nav.more}>
            <Menu className="size-5" aria-hidden />
          </summary>
          <div className="absolute end-0 top-full mt-2 flex w-56 flex-col rounded-xl border border-line bg-surface p-2 shadow-lg [&>*]:justify-start">
            <div className="px-3 py-2">
              <p className="text-sm font-medium">{user.name}</p>
              <p className="text-xs text-ink-faint">{t.roles[user.role]}</p>
            </div>
            {isManager && (
              <>
                <Link href="/staff" className={buttonStyles.ghost}>
                  {t.nav.staff}
                </Link>
                <Link href="/products" className={buttonStyles.ghost}>
                  {t.nav.products}
                </Link>
              </>
            )}
            {preferences}
          </div>
        </details>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-4 pt-6 pb-28 md:px-8 md:py-8">{children}</main>
      <BottomNav labels={t.nav} />
    </div>
  );
}
