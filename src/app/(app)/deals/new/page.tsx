import Link from "next/link";
import { Search } from "lucide-react";
import { DealStatus } from "@/generated/prisma/enums";
import { requireUser } from "@/server/session";
import { isManager, visibleCallsWhere } from "@/server/viewer";
import { suggestCompanies } from "@/server/data/companies";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { CompanyMark } from "@/components/company/CompanyRecord";
import { fieldStyles, panelStyles } from "@/components/ui/styles";
import { DealForm } from "../DealForm";

export default async function NewDealPage({ searchParams }: PageProps<"/deals/new">) {
  const user = await requireUser();
  const { companyId, callId, q } = await searchParams;
  const t = await getT();
  const d = t.deals;

  const company =
    typeof companyId === "string" ? await user.viewer.db.company.findUnique({ where: { id: companyId }, select: { id: true, name: true } }) : null;

  if (!company) {
    const query = typeof q === "string" ? q.slice(0, 100) : "";
    const { matches } = query ? await suggestCompanies(user.viewer, query) : { matches: [] };
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <PageHeader title={d.new} subtitle={d.pickCompany} />
        <form className="relative">
          <Search className="pointer-events-none absolute start-2 top-1/2 size-4 -translate-y-1/2 stroke-[1.6] text-ink-faint" aria-hidden />
          <input name="q" type="search" defaultValue={query} placeholder={d.pickCompanySearch} autoFocus className={`${fieldStyles} ps-8`} />
        </form>
        {query && (
          <section className={panelStyles}>
            {matches.length === 0 ? (
              <EmptyState message={d.pickCompanyEmpty} />
            ) : (
              <ul className="divide-y divide-line">
                {matches.map((m) => (
                  <li key={m.id}>
                    <Link href={`/deals/new?companyId=${m.id}`} className="flex items-center gap-2 px-4 py-3 text-sm hover:bg-surface-hover">
                      <CompanyMark name={m.name} />
                      <span className="font-medium">{m.name}</span>
                      {m.phone && (
                        <span dir="ltr" className="ms-auto text-ink-faint">
                          {m.phone}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    );
  }

  const call =
    typeof callId === "string"
      ? await user.viewer.db.call.findFirst({
          where: { id: callId, companyId: company.id, ...visibleCallsWhere(user.viewer) },
          select: { id: true, notes: true },
        })
      : null;
  const people = isManager(user.viewer)
    ? await user.viewer.db.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
    : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader title={d.new} subtitle={company.name} />
      <DealForm
        dealId={null}
        companyId={company.id}
        callId={call?.id ?? null}
        initial={{ title: "", totalAmount: "", currency: "USD", status: DealStatus.ACTIVE, notes: call?.notes ?? "", ownerId: user.id }}
        people={people}
        cancelHref={`/companies/${company.id}`}
        labels={d}
      />
    </div>
  );
}
