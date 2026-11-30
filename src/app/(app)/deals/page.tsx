import Link from "next/link";
import { Plus } from "lucide-react";
import { DealStatus } from "@/generated/prisma/enums";
import { requireUser } from "@/server/session";
import { isManager } from "@/server/viewer";
import { listDeals, overduePayments, type DealStatusFilter } from "@/server/data/deals";
import { getFormatters, getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { DealStatusTag } from "@/components/ui/DealTags";
import { buttonStyles, panelStyles, tableStyles } from "@/components/ui/styles";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";

const FILTERS: DealStatusFilter[] = [DealStatus.ACTIVE, DealStatus.COMPLETED, DealStatus.CANCELLED, "ALL"];

function parseFilter(value: unknown): DealStatusFilter {
  return FILTERS.includes(value as DealStatusFilter) ? (value as DealStatusFilter) : DealStatus.ACTIVE;
}

export default async function DealsPage({ searchParams }: PageProps<"/deals">) {
  const user = await requireUser();
  const filter = parseFilter((await searchParams).status);
  const manager = isManager(user.viewer);
  const [t, fmt, deals, overdue] = await Promise.all([
    getT(),
    getFormatters(user.viewer.timeZone),
    listDeals(user.viewer, filter),
    overduePayments(user.viewer),
  ]);
  const d = t.deals;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={d.title}
        subtitle={manager ? d.subtitle : d.subtitleStaff}
        actions={
          <Link href="/deals/new" className={buttonStyles.primary}>
            <Plus aria-hidden />
            {d.new}
          </Link>
        }
      />

      {overdue.length > 0 && (
        <section className={panelStyles}>
          <h2 className="border-b border-line px-4 py-3 text-sm font-semibold text-bad-ink">
            {d.overdueTitle} · {fmt.number(overdue.length)}
          </h2>
          <ul className="divide-y divide-divider">
            {overdue.map((payment) => (
              <li key={payment.id} className="flex items-center gap-3 px-4 py-2.5">
                <Link href={`/deals/${payment.deal.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-medium hover:text-brand">
                    {payment.deal.company.name} · <span className="font-normal text-ink-soft">{payment.deal.title}</span>
                  </p>
                  <p className="truncate text-sm text-bad-ink">
                    {format(d.overdueItem, { amount: fmt.money(payment.amount, payment.deal.currency), date: fmt.date(payment.dueOn) })}
                    {manager && <span className="text-ink-faint"> · {payment.deal.owner.name}</span>}
                  </p>
                </Link>
                <WhatsAppLink phone={payment.deal.company.phone} label={t.nav.whatsapp} compact />
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav className="flex flex-wrap gap-1" aria-label={d.statusLabel}>
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === DealStatus.ACTIVE ? "/deals" : `/deals?status=${f}`}
            className={`h-7 rounded-md px-2.5 text-sm leading-7 ${f === filter ? "bg-surface-hover font-medium text-ink" : "text-ink-soft hover:bg-surface-hover"}`}
          >
            {d.filters[f]}
          </Link>
        ))}
      </nav>

      <div className={tableStyles.wrap}>
        {deals.length === 0 ? (
          <EmptyState message={filter === DealStatus.ACTIVE ? d.empty : d.emptyFilter} />
        ) : (
          <table className={`${tableStyles.table} min-w-[820px]`}>
            <thead>
              <tr className={tableStyles.headRow}>
                <th className={tableStyles.head}>{d.company}</th>
                {manager && <th className={tableStyles.head}>{d.owner}</th>}
                <th className={tableStyles.head}>{d.total}</th>
                <th className={tableStyles.head}>{d.paid}</th>
                <th className={tableStyles.head}>{d.remaining}</th>
                <th className={tableStyles.head}>{d.nextDue}</th>
                <th className={tableStyles.head}>{d.containers}</th>
                <th className={tableStyles.head}>{d.statusLabel}</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((deal) => {
                const money = (amount: number) => fmt.money(amount, deal.currency);
                const { summary } = deal;
                return (
                  <tr key={deal.id} className={tableStyles.row}>
                    <td className={tableStyles.cell}>
                      <Link href={`/deals/${deal.id}`} className="block max-w-72 hover:underline">
                        <span className="block truncate font-medium">{deal.company.name}</span>
                        <span className="block truncate text-xs text-ink-faint">{deal.title}</span>
                      </Link>
                    </td>
                    {manager && <td className={tableStyles.cell}>{deal.owner.name}</td>}
                    <td className={`${tableStyles.cell} tabular-nums whitespace-nowrap`}>{money(summary.total)}</td>
                    <td className={`${tableStyles.cell} tabular-nums whitespace-nowrap`}>{money(summary.paid)}</td>
                    <td className={`${tableStyles.cell} tabular-nums whitespace-nowrap`}>{money(summary.remaining)}</td>
                    <td className={`${tableStyles.cell} whitespace-nowrap ${summary.overdueCount > 0 ? "text-bad-ink" : ""}`}>
                      {summary.nextDue ? `${money(summary.nextDue.amount)} · ${fmt.date(summary.nextDue.dueOn)}` : "—"}
                    </td>
                    <td className={`${tableStyles.cell} whitespace-nowrap`}>
                      {deal.containers.total > 0
                        ? format(d.containersDelivered, {
                            delivered: fmt.number(deal.containers.delivered),
                            total: fmt.number(deal.containers.total),
                          })
                        : "—"}
                    </td>
                    <td className={tableStyles.cell}>
                      <DealStatusTag status={deal.status} label={d.status[deal.status]} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
