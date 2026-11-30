import Link from "next/link";
import { Search } from "lucide-react";
import { requireUser } from "@/server/session";
import { getCompanyWithHistory, listCompanies } from "@/server/data/companies";
import { isManager } from "@/server/viewer";
import { getFormatters, getT } from "@/i18n/server";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { fieldStyles, tableStyles } from "@/components/ui/styles";
import { CompanyMark, CompanyRecord } from "@/components/company/CompanyRecord";
import { SidePanel } from "@/components/shell/SidePanel";

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const user = await requireUser();
  const { q, preview } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const previewId = typeof preview === "string" ? preview : null;
  const [t, fmt, companies, previewData] = await Promise.all([
    getT(),
    getFormatters(user.viewer.timeZone),
    listCompanies(user.viewer, query),
    previewId ? getCompanyWithHistory(user.viewer, previewId) : null,
  ]);
  const canEdit = (callUserId: string) => isManager(user.viewer) || callUserId === user.id;
  const baseHref = query ? `/companies?q=${encodeURIComponent(query)}` : "/companies";
  const previewHref = (id: string) => `${baseHref}${query ? "&" : "?"}preview=${id}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-faint">
          {isManager(user.viewer) ? t.companies.subtitleManager : t.companies.subtitleStaff}
        </p>
        <form className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-2 top-1/2 size-4 -translate-y-1/2 stroke-[1.6] text-ink-faint" aria-hidden />
          <input name="q" type="search" defaultValue={query} placeholder={t.companies.search} className={`${fieldStyles} ps-8`} />
        </form>
      </div>

      {companies.length === 0 ? (
        <div className={tableStyles.wrap}>
          <EmptyState message={query ? t.companies.noResults : t.companies.empty} />
        </div>
      ) : (
        <div className={tableStyles.wrap}>
          <table className={`${tableStyles.table} min-w-[720px]`}>
            <thead>
              <tr className={tableStyles.headRow}>
                <th className={tableStyles.head}>{t.companies.name}</th>
                <th className={tableStyles.head}>{t.companies.lastResult}</th>
                <th className={tableStyles.head}>{t.companies.calls}</th>
                <th className={tableStyles.head}>{t.companies.lastCall}</th>
                <th className={tableStyles.head}>{t.companies.phone}</th>
                <th className={`${tableStyles.head} w-[35%]`}>{t.companies.notes}</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id} className={`${tableStyles.row} ${company.id === previewId ? "bg-selected" : ""}`}>
                  <td className={tableStyles.cell}>
                    <Link href={previewHref(company.id)} scroll={false} className="flex items-center gap-2 font-medium hover:underline">
                      <CompanyMark name={company.name} />
                      <span className="truncate">{company.name}</span>
                    </Link>
                  </td>
                  <td className={tableStyles.cell}>
                    {company.lastCall && <ResultBadge result={company.lastCall.result} label={t.results[company.lastCall.result]} />}
                  </td>
                  <td className={`${tableStyles.cell} tabular-nums`}>{fmt.number(company.callCount)}</td>
                  <td className={`${tableStyles.cell} whitespace-nowrap`}>{company.lastCall ? fmt.date(company.lastCall.calledAt) : ""}</td>
                  <td className={tableStyles.cell} dir="ltr">
                    <span className="block text-start whitespace-nowrap">{company.phone}</span>
                  </td>
                  <td className={`${tableStyles.cell} max-w-0`}>
                    <span className="block truncate" title={company.lastCall?.notes}>
                      {company.lastCall?.notes}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {previewData && (
        <SidePanel
          closeHref={baseHref}
          openHref={`/companies/${previewData.company.id}`}
          title={previewData.company.name}
          closeLabel={t.companies.closePanel}
          openLabel={t.companies.openFull}
        >
          <CompanyRecord data={previewData} t={t} fmt={fmt} canEdit={canEdit} layout="panel" />
        </SidePanel>
      )}
    </div>
  );
}
