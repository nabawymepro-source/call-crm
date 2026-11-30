import Link from "next/link";
import { Role } from "@/generated/prisma/enums";
import { requireUser } from "@/server/session";
import { logout } from "@/server/actions/auth";
import { getLocale, getT } from "@/i18n/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [user, t, locale] = await Promise.all([requireUser(), getT(), getLocale()]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-bold text-brand-700">{user.tenant.name}</span>
          <nav className="flex gap-1 text-sm font-medium">
            <Link href="/" className="rounded-md px-3 py-1.5 hover:bg-slate-100">
              {t.nav.home}
            </Link>
            {user.role === Role.MANAGER && (
              <Link href="/staff" className="rounded-md px-3 py-1.5 hover:bg-slate-100">
                {t.nav.staff}
              </Link>
            )}
          </nav>
          <div className="ms-auto flex items-center gap-1">
            <span className="hidden px-2 text-sm text-slate-500 sm:inline">{user.name}</span>
            <LanguageSwitch current={locale} label={t.nav.language} />
            <form action={logout}>
              <button type="submit" className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">
                {t.nav.signOut}
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
