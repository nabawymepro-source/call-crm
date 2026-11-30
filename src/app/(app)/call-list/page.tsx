import Link from "next/link";
import { PhoneCall, Search } from "lucide-react";
import { requireUser } from "@/server/session";
import { isManager } from "@/server/viewer";
import { CALL_LIST_PAGE_SIZE, myCallList, teamCallList } from "@/server/data/call-list";
import { getFormatters, getLocale, getT } from "@/i18n/server";
import { format, intlLocale } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { CompanyMark } from "@/components/company/CompanyRecord";
import { fieldStyles, panelStyles, smallButtonStyles } from "@/components/ui/styles";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { Pager } from "@/components/ui/Pager";
import { AssignTable } from "./AssignTable";

export default async function CallListPage({ searchParams }: PageProps<"/call-list">) {
  const user = await requireUser();
  const { q, who, page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const query = typeof q === "string" ? q.slice(0, 100) : "";
  const filter = typeof who === "string" && who ? who : "all";
  const [t, fmt, locale] = await Promise.all([getT(), getFormatters(user.viewer.timeZone), getLocale()]);
  const c = t.callList;
  const manager = isManager(user.viewer);
  const pager = (total: number, shown: number, params: Record<string, string>) => (
    <Pager
      page={page}
      pageSize={CALL_LIST_PAGE_SIZE}
      total={total}
      basePath="/call-list"
      params={params}
      labels={{
        previous: t.pager.previous,
        next: t.pager.next,
        range: format(t.pager.range, {
          from: fmt.number((page - 1) * CALL_LIST_PAGE_SIZE + (shown ? 1 : 0)),
          to: fmt.number((page - 1) * CALL_LIST_PAGE_SIZE + shown),
          total: fmt.number(total),
        }),
      }}
    />
  );

  const searchForm = (
    <form className="relative w-full sm:w-72">
      {manager && filter !== "all" && <input type="hidden" name="who" value={filter} />}
      <Search className="pointer-events-none absolute start-2 top-1/2 size-4 -translate-y-1/2 stroke-[1.6] text-ink-faint" aria-hidden />
      <input name="q" type="search" defaultValue={query} placeholder={c.search} className={`${fieldStyles} ps-8`} />
    </form>
  );

  if (!manager) {
    const { companies, total } = await myCallList(user.viewer, query, page);
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={c.title} subtitle={c.subtitleStaff} />
        {searchForm}
        <section className={panelStyles}>
          {companies.length === 0 ? (
            <EmptyState message={query ? c.noResults : c.empty} />
          ) : (
            <ul className="divide-y divide-divider">
              {companies.map((company) => (
                <li key={company.id} className="flex items-center gap-3 px-3 py-2.5">
                  <CompanyMark name={company.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{company.name}</p>
                    <p className="truncate text-xs text-ink-faint">
                      {[company.contactPerson, company.country].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {company.phone && (
                    <a href={`tel:${company.phone}`} dir="ltr" className="hidden text-sm text-ink-soft hover:text-brand sm:block">
                      {company.phone}
                    </a>
                  )}
                  <WhatsAppLink phone={company.phone} label={t.nav.whatsapp} compact />
                  <Link href={`/calls/new?companyId=${company.id}`} className={smallButtonStyles.secondary}>
                    <PhoneCall aria-hidden />
                    {c.logCall}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {pager(total, companies.length, query ? { q: query } : {})}
      </div>
    );
  }

  const data = await teamCallList(user.viewer, filter, query, page);
  const tab = (value: string, label: string, count: number) => {
    const params = new URLSearchParams({ ...(value !== "all" ? { who: value } : {}), ...(query ? { q: query } : {}) });
    const active = filter === value;
    return (
      <Link
        key={value}
        href={`/call-list${params.size ? `?${params}` : ""}`}
        className={`flex h-7 items-center gap-1.5 rounded-md px-2 text-sm ${
          active ? "bg-surface-hover font-medium text-ink" : "text-ink-soft hover:bg-surface-hover"
        }`}
      >
        {label}
        <span className="text-xs text-ink-faint tabular-nums">{fmt.number(count)}</span>
      </Link>
    );
  };
  const totalWaiting = data.unassigned + data.people.reduce((sum, p) => sum + p.pending, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={c.title} subtitle={c.subtitleManager} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1">
          {tab("all", c.all, totalWaiting)}
          {tab("unassigned", c.unassigned, data.unassigned)}
          {data.people.map((p) => tab(p.id, p.name, p.pending))}
        </nav>
        {searchForm}
      </div>
      {data.companies.length === 0 ? (
        <section className={panelStyles}>
          <EmptyState message={query ? c.noResults : c.emptyManager} />
        </section>
      ) : (
        <>
          <AssignTable
            t={c}
            numberLocale={intlLocale(locale)}
            whatsappLabel={t.nav.whatsapp}
            people={data.people.map((p) => ({ id: p.id, name: p.name }))}
            rows={data.companies.map((company) => ({
              id: company.id,
              name: company.name,
              phone: company.phone,
              assignee: company.assignedTo?.name ?? null,
            }))}
          />
          {pager(data.total, data.companies.length, { ...(filter !== "all" ? { who: filter } : {}), ...(query ? { q: query } : {}) })}
        </>
      )}
    </div>
  );
}
