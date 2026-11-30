import { Download } from "lucide-react";
import { requireManager } from "@/server/session";
import { getLocale, getT } from "@/i18n/server";
import { intlLocale } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonStyles } from "@/components/ui/styles";
import { ImportWizard } from "./ImportWizard";

export default async function ImportPage() {
  await requireManager();
  const [t, locale] = await Promise.all([getT(), getLocale()]);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader
        title={t.importer.title}
        subtitle={t.importer.subtitle}
        actions={
          <a href="/import/template" className={buttonStyles.secondary}>
            <Download aria-hidden />
            {t.importer.template}
          </a>
        }
      />
      <ImportWizard t={t.importer} numberLocale={intlLocale(locale)} />
    </div>
  );
}
