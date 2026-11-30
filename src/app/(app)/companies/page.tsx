import Link from "next/link";
import { Search } from "lucide-react";
import { requireUser } from "@/server/session";
import { listCompanies } from "@/server/data/companies";
import { isManager } from "@/server/viewer";
import { getFormatters, getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { fieldStyles, panelStyles } from "@/components/ui/styles";

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const user = await requireUser();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const [t, fmt, companies] = await Promise.all([
    getT(),
    getFormatters(user.viewer.timeZone),
    listCompanies(user.viewer, query),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.companies.title}
        subtitle={isManager(user.viewer) ? t.companies.subtitleManager : t.companies.subtitleStaff}
      />

      <form className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input name="q" type="search" defaultValue={query} placeholder={t.companies.search} className={`${fieldStyles} ps-11`} />
      </form>

      <section className={panelStyles}>
        {companies.length === 0 ? (
          <EmptyState message={query ? t.companies.noResults : t.companies.empty} />
        ) : (
          <ul className="divide-y divide-line">
            {companies.map((company) => (
              <li key={company.id}>
                <Link href={`/companies/${company.id}`} className="flex flex-col gap-1 px-4 py-3.5 hover:bg-surface-muted sm:flex-row sm:items-center sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium">{company.name}</p>
                      {company.lastCall && <ResultBadge result={company.lastCall.result} label={t.results[company.lastCall.result]} />}
                    </div>
                    {company.lastCall && <p className="mt-0.5 truncate text-sm text-ink-soft">{company.lastCall.notes}</p>}
                  </div>
                  <div className="flex shrink-0 gap-4 text-xs text-ink-faint sm:w-48 sm:justify-end">
                    <span>{fmt.number(company.callCount)} {t.companies.calls}</span>
                    {company.lastCall && <span>{fmt.date(company.lastCall.calledAt)}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
