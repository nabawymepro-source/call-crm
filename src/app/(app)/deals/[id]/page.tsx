import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireUser } from "@/server/session";
import { getDeal } from "@/server/data/deals";
import { getFormatters, getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { toDateInput } from "@/lib/time";
import { StatTile } from "@/components/ui/StatTile";
import { Tag } from "@/components/ui/Tag";
import { ContainerStatusTag, DealStatusTag } from "@/components/ui/DealTags";
import { CompanyMark } from "@/components/company/CompanyRecord";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { buttonStyles, panelStyles, sectionLabelStyles } from "@/components/ui/styles";
import { AddContainerForm, AddPaymentForm, ContainerEditor, PaymentButtons } from "./DealControls";

export default async function DealPage({ params }: PageProps<"/deals/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const [deal, t, fmt] = await Promise.all([getDeal(user.viewer, id), getT(), getFormatters(user.viewer.timeZone)]);
  if (!deal) notFound();
  const d = t.deals;
  const money = (amount: number) => fmt.money(amount, deal.currency);
  const { summary } = deal;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <CompanyMark name={deal.company.name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold">{deal.title}</h1>
              <DealStatusTag status={deal.status} label={d.status[deal.status]} />
            </div>
            <p className="flex flex-wrap items-center gap-x-1 text-sm text-ink-faint">
              <Link href={`/companies/${deal.company.id}`} className="font-medium text-ink-soft hover:underline">
                {deal.company.name}
              </Link>
              <span>· {d.owner}: {deal.owner.name}</span>
              <span>· {fmt.date(deal.createdAt)}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <WhatsAppLink phone={deal.company.phone} label={t.nav.whatsapp} compact />
          <Link href={`/deals/${deal.id}/edit`} className={buttonStyles.secondary}>
            <Pencil aria-hidden />
            {d.edit}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={d.total} value={money(summary.total)} />
        <StatTile label={d.paid} value={money(summary.paid)} tone="good" />
        <StatTile label={d.remaining} value={money(summary.remaining)} tone={summary.remaining > 0 ? "warn" : "good"} />
        <StatTile
          label={summary.overdueCount > 0 ? d.overdueTitle : d.nextDue}
          value={
            summary.overdueCount > 0
              ? money(summary.overdueAmount)
              : summary.nextDue
                ? fmt.date(summary.nextDue.dueOn)
                : d.noNextDue
          }
          tone={summary.overdueCount > 0 ? "bad" : "default"}
        />
      </div>

      {deal.notes && (
        <p className="rounded-lg border border-line px-3 py-2 text-sm leading-relaxed whitespace-pre-line">{deal.notes}</p>
      )}

      <section className={panelStyles}>
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className={sectionLabelStyles}>{d.payments.title}</h2>
          {summary.unscheduled > 0 && (
            <span className="text-xs text-warn-ink">
              {d.unscheduled}: {money(summary.unscheduled)}
            </span>
          )}
        </header>
        {deal.payments.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-faint">{d.payments.empty}</p>
        ) : (
          <ul className="divide-y divide-divider">
            {deal.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
                <span className="w-32 font-medium tabular-nums">{money(payment.amount)}</span>
                <span className="text-sm text-ink-soft">{fmt.date(payment.dueOn)}</span>
                {payment.paidAt ? (
                  <Tag color="green">{format(d.payments.paidOn, { date: fmt.date(payment.paidAt) })}</Tag>
                ) : payment.overdue ? (
                  <Tag color="red">{d.payments.overdue}</Tag>
                ) : (
                  <Tag>{d.payments.pending}</Tag>
                )}
                {payment.notes && <span className="min-w-0 flex-1 truncate text-sm text-ink-faint">{payment.notes}</span>}
                <div className="ms-auto">
                  <PaymentButtons paymentId={payment.id} paid={Boolean(payment.paidAt)} labels={d} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <AddPaymentForm dealId={deal.id} today={toDateInput(new Date(), user.viewer.timeZone)} labels={d} />
      </section>

      <section className={panelStyles}>
        <header className="flex items-baseline justify-between border-b border-line px-4 py-3">
          <h2 className={sectionLabelStyles}>{d.shipments.title}</h2>
          {deal.containers.length > 0 && (
            <span className="text-xs text-ink-faint">
              {format(d.containersDelivered, {
                delivered: fmt.number(deal.containers.filter((c) => c.status === "DELIVERED").length),
                total: fmt.number(deal.containers.length),
              })}
            </span>
          )}
        </header>
        {deal.containers.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-ink-faint">{d.shipments.empty}</p>
        ) : (
          <ul className="divide-y divide-divider">
            {deal.containers.map((container) => (
              <li key={container.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
                <span className="font-medium">{format(d.shipments.number, { number: fmt.number(container.number) })}</span>
                <ContainerStatusTag status={container.status} label={d.shipments.status[container.status]} />
                {container.reference && (
                  <span dir="ltr" className="text-sm text-ink-soft">
                    {container.reference}
                  </span>
                )}
                {container.notes && <span className="min-w-0 flex-1 truncate text-sm text-ink-faint">{container.notes}</span>}
                <div className="ms-auto">
                  <ContainerEditor dealId={deal.id} container={container} labels={d} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <AddContainerForm dealId={deal.id} labels={d} />
      </section>
    </div>
  );
}
