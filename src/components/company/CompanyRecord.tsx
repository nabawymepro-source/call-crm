import Link from "next/link";
import { CalendarClock, Globe, Handshake, Mail, Pencil, Phone, Plus, User } from "lucide-react";
import { CallResult, type DealStatus } from "@/generated/prisma/enums";
import { DealStatusTag } from "@/components/ui/DealTags";
import type { getCompanyWithHistory } from "@/server/data/companies";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";
import type { Formatters } from "@/i18n/server";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { ProductTag } from "@/components/ui/ProductTag";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { buttonStyles, sectionLabelStyles, smallButtonStyles } from "@/components/ui/styles";

type Data = NonNullable<Awaited<ReturnType<typeof getCompanyWithHistory>>>;

type Props = {
  data: Data;
  t: Dictionary;
  fmt: Formatters;
  canEdit: (callUserId: string) => boolean;
  layout: "page" | "panel";
  deals?: { id: string; title: string; status: DealStatus; totalAmount: number; currency: string }[];
};

export function CompanyMark({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded bg-brand-soft font-semibold text-brand-soft-ink ${
        size === "lg" ? "size-8 text-sm" : "size-4 text-[10px]"
      }`}
    >
      {name.trim().charAt(0)}
    </span>
  );
}

export function CompanyRecord({ data, t, fmt, canEdit, layout, deals = [] }: Props) {
  const { company, calls } = data;
  const fields = [
    { icon: User, label: t.call.contactPerson, value: company.contactPerson },
    { icon: Phone, label: t.call.phone, value: company.phone, href: company.phone ? `tel:${company.phone}` : null, ltr: true, whatsapp: true },
    { icon: Mail, label: t.call.email, value: company.email, href: company.email ? `mailto:${company.email}` : null, ltr: true },
    { icon: Globe, label: t.call.country, value: company.country },
  ];

  const summary = (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <CompanyMark name={company.name} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold">{company.name}</h1>
          <p className="text-xs text-ink-faint">
            {format(t.companies.since, { date: fmt.date(company.createdAt) })}
            {company.addedBy && ` · ${format(t.companies.by, { name: company.addedBy })}`}
          </p>
        </div>
      </div>
      <dl className="flex flex-col">
        {fields.map(({ icon: Icon, label, value, href, ltr, whatsapp }) => (
          <div key={label} className="flex h-8 items-center gap-2 text-sm">
            <dt className="flex w-32 shrink-0 items-center gap-2 text-ink-faint">
              <Icon className="size-4 stroke-[1.6]" aria-hidden />
              {label}
            </dt>
            <dd className="min-w-0 truncate">
              {!value ? (
                <span className="text-ink-light">—</span>
              ) : href ? (
                <a href={href} dir={ltr ? "ltr" : undefined} className="text-ink hover:text-brand">
                  {value}
                </a>
              ) : (
                <span className="text-ink">{value}</span>
              )}
            </dd>
            {whatsapp && value && <WhatsAppLink phone={value} label={t.nav.whatsapp} compact />}
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Link href={`/calls/new?companyId=${company.id}`} className={buttonStyles.primary}>
          <Plus aria-hidden />
          {t.companies.logAnother}
        </Link>
        <Link href={`/deals/new?companyId=${company.id}`} className={buttonStyles.secondary}>
          <Handshake aria-hidden />
          {t.deals.new}
        </Link>
        <Link href={`/companies/${company.id}/edit`} className={buttonStyles.secondary}>
          <Pencil aria-hidden />
          {t.companies.editCompany}
        </Link>
      </div>
      {deals.length > 0 && (
        <div className="flex flex-col gap-1">
          <h2 className={sectionLabelStyles}>{t.deals.companyDeals}</h2>
          <ul className="flex flex-col">
            {deals.map((deal) => (
              <li key={deal.id}>
                <Link href={`/deals/${deal.id}`} className="flex h-8 items-center gap-2 rounded-md px-1 text-sm hover:bg-surface-hover">
                  <Handshake className="size-4 shrink-0 stroke-[1.6] text-ink-faint" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{deal.title}</span>
                  <span className="text-ink-faint tabular-nums">{fmt.money(deal.totalAmount, deal.currency)}</span>
                  <DealStatusTag status={deal.status} label={t.deals.status[deal.status]} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );

  const timeline = (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between border-b border-line pb-2">
        <h2 className={sectionLabelStyles}>{t.companies.history}</h2>
        <span className="text-xs text-ink-faint">{format(t.companies.callCount, { count: fmt.number(calls.length) })}</span>
      </div>
      <ol className="flex flex-col">
        {calls.map((call, index) => (
          <li key={call.id} className="relative flex gap-3 pb-5">
            {index < calls.length - 1 && <span className="absolute start-[7px] top-5 bottom-0 w-px bg-line" aria-hidden />}
            <span className="mt-1.5 size-[15px] shrink-0 rounded-full border-2 border-surface bg-line-strong ring-1 ring-line" />
            <article className="flex min-w-0 flex-1 flex-col gap-2">
              <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <ResultBadge result={call.result} label={t.results[call.result]} />
                {call.callerName && <span className="font-medium text-ink">{call.callerName}</span>}
                <span className="text-ink-faint">{fmt.dateTime(call.calledAt)}</span>
                {canEdit(call.userId) && (
                  <span className="ms-auto flex items-center gap-1">
                    {call.result === CallResult.INTERESTED && (
                      <Link href={`/deals/new?companyId=${company.id}&callId=${call.id}`} className={smallButtonStyles.ghost}>
                        <Handshake aria-hidden />
                        {t.deals.fromCallButton}
                      </Link>
                    )}
                    <Link href={`/calls/${call.id}/edit`} className={smallButtonStyles.ghost} aria-label={t.companies.edit}>
                      <Pencil aria-hidden />
                    </Link>
                  </span>
                )}
              </header>
              <div className="rounded-lg border border-line px-3 py-2">
                <p className="whitespace-pre-line text-sm leading-relaxed">{call.notes}</p>
                {(call.products.length > 0 || call.otherProducts) && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {call.products.map((p) => (
                      <ProductTag key={p.id} name={p.name} color={p.color} />
                    ))}
                    {call.otherProducts && <ProductTag name={call.otherProducts} color="#999999" />}
                  </div>
                )}
              </div>
              {call.editedAt && (
                <p className="text-xs text-ink-light">
                  {format(t.companies.edited, { date: fmt.dateTime(call.editedAt) })}
                  {call.editedByName && ` · ${format(t.companies.by, { name: call.editedByName })}`}
                </p>
              )}
              {call.followUpOn && (
                <p
                  className={`flex items-center gap-1.5 text-xs ${call.followUpDoneAt ? "text-ink-light line-through" : "text-warn-ink"}`}
                >
                  <CalendarClock className="size-3.5" aria-hidden />
                  {format(t.companies.followUp, { date: fmt.date(call.followUpOn) })}
                </p>
              )}
            </article>
          </li>
        ))}
      </ol>
    </section>
  );

  if (layout === "panel") {
    return (
      <div className="flex flex-col gap-6">
        {summary}
        {timeline}
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="lg:border-e lg:border-line lg:pe-6">{summary}</div>
      {timeline}
    </div>
  );
}
