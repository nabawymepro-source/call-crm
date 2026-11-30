import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Globe, Mail, Pencil, Phone, Plus, User } from "lucide-react";
import { requireUser } from "@/server/session";
import { getCompanyWithHistory } from "@/server/data/companies";
import { isManager } from "@/server/viewer";
import { getFormatters, getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { ProductTag } from "@/components/ui/ProductTag";
import { buttonStyles, panelStyles } from "@/components/ui/styles";

export default async function CompanyPage({ params }: PageProps<"/companies/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getCompanyWithHistory(user.viewer, id);
  if (!data) notFound();

  const [t, fmt] = await Promise.all([getT(), getFormatters(user.viewer.timeZone)]);
  const { company, calls } = data;
  const canEdit = (callUserId: string) => isManager(user.viewer) || callUserId === user.id;

  const details = [
    { icon: User, value: company.contactPerson },
    { icon: Phone, value: company.phone, href: company.phone ? `tel:${company.phone}` : null, ltr: true },
    { icon: Mail, value: company.email, href: company.email ? `mailto:${company.email}` : null, ltr: true },
    { icon: Globe, value: company.country },
  ].filter((d) => d.value);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <aside className="flex min-w-0 flex-col gap-4 lg:order-last">
        <section className={`${panelStyles} flex flex-col gap-4 p-5`}>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{company.name}</h1>
            <p className="mt-1 text-xs text-ink-faint">{format(t.companies.since, { date: fmt.date(company.createdAt) })}</p>
          </div>
          {details.length > 0 && (
            <ul className="flex flex-col gap-2.5 text-sm">
              {details.map(({ icon: Icon, value, href, ltr }) => (
                <li key={value} className="flex items-center gap-2.5 text-ink-soft">
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {href ? (
                    <a href={href} dir={ltr ? "ltr" : undefined} className="text-ink hover:text-brand">
                      {value}
                    </a>
                  ) : (
                    <span className="text-ink">{value}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Link href={`/calls/new?companyId=${company.id}`} className={buttonStyles.primary}>
            <Plus className="size-4" aria-hidden />
            {t.companies.logAnother}
          </Link>
        </section>
      </aside>

      <section className="flex min-w-0 flex-col gap-3 lg:col-span-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">{t.companies.history}</h2>
          <span className="text-sm text-ink-faint">{format(t.companies.callCount, { count: fmt.number(calls.length) })}</span>
        </div>

        <ol className="relative flex flex-col gap-3 border-s border-line ps-5">
          {calls.map((call) => (
            <li key={call.id} className="relative">
              <span className="absolute -start-[25px] top-5 size-2.5 rounded-full border-2 border-surface bg-line-strong" />
              <article className={`${panelStyles} flex flex-col gap-3 p-4`}>
                <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <ResultBadge result={call.result} label={t.results[call.result]} />
                  <span className="text-sm text-ink-soft">{fmt.dateTime(call.calledAt)}</span>
                  {call.callerName && (
                    <span className="text-sm text-ink-faint">{format(t.companies.by, { name: call.callerName })}</span>
                  )}
                  {canEdit(call.userId) && (
                    <Link href={`/calls/${call.id}/edit`} className={`${buttonStyles.ghost} ms-auto px-2 py-1`} aria-label={t.companies.edit}>
                      <Pencil className="size-4" aria-hidden />
                    </Link>
                  )}
                </header>
                <p className="whitespace-pre-line text-[15px] leading-relaxed">{call.notes}</p>
                {(call.products.length > 0 || call.otherProducts) && (
                  <div className="flex flex-wrap gap-1.5">
                    {call.products.map((p) => (
                      <ProductTag key={p.id} name={p.name} color={p.color} />
                    ))}
                    {call.otherProducts && <ProductTag name={call.otherProducts} color="#888780" />}
                  </div>
                )}
                {call.followUpOn && (
                  <p
                    className={`flex items-center gap-1.5 text-xs ${call.followUpDoneAt ? "text-ink-faint line-through" : "text-warn-ink"}`}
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
    </div>
  );
}
