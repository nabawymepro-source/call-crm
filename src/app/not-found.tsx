import Link from "next/link";
import { getT } from "@/i18n/server";
import { buttonStyles } from "@/components/ui/styles";

export default async function NotFound() {
  const t = await getT();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-semibold">{t.errors.notFoundTitle}</h1>
      <p className="max-w-sm text-sm text-ink-faint">{t.errors.notFound}</p>
      <Link href="/" className={buttonStyles.secondary}>
        {t.errors.home}
      </Link>
    </main>
  );
}
