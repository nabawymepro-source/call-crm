import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/session";
import { getLocale, getT } from "@/i18n/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  const [t, locale] = await Promise.all([getT(), getLocale()]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="absolute end-4 top-4">
        <LanguageSwitch current={locale} label={t.nav.language} />
      </div>
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6 shadow-light">
        <p className="text-sm font-semibold text-brand">{t.appName}</p>
        <h1 className="mt-1 text-xl font-semibold">{t.login.title}</h1>
        <p className="mt-2 mb-6 text-sm text-ink-soft">{t.login.subtitle}</p>
        <LoginForm t={t.login} />
      </div>
    </main>
  );
}
