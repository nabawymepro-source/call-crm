import { requireUser } from "@/server/session";
import { getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";

export default async function HomePage() {
  const [user, t] = await Promise.all([requireUser(), getT()]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-2xl font-bold">{format(t.home.welcome, { name: user.name })}</h1>
      <p className="mt-2 text-slate-600">
        {t.home.roleLabel}: <span className="font-semibold">{t.roles[user.role]}</span>
      </p>
      <p className="mt-6 text-sm text-slate-500">{t.home.comingSoon}</p>
    </section>
  );
}
