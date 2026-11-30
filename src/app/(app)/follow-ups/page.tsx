import Link from "next/link";
import { requireUser } from "@/server/session";
import { listFollowUps } from "@/server/data/calls";
import { getFormatters, getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { panelStyles } from "@/components/ui/styles";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { FollowUpDoneButton } from "./FollowUpDoneButton";

export default async function FollowUpsPage() {
  const user = await requireUser();
  const [t, fmt, groups] = await Promise.all([getT(), getFormatters(user.viewer.timeZone), listFollowUps(user.viewer)]);

  const sections = [
    { key: "overdue", title: t.followUps.overdue, items: groups.overdue, tone: "text-bad-ink" },
    { key: "today", title: t.followUps.today, items: groups.today, tone: "text-warn-ink" },
    { key: "upcoming", title: t.followUps.upcoming, items: groups.upcoming, tone: "text-ink-soft" },
  ].filter((s) => s.items.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.followUps.title} subtitle={t.followUps.subtitle} />
      {sections.length === 0 ? (
        <section className={panelStyles}>
          <EmptyState message={t.followUps.empty} />
        </section>
      ) : (
        sections.map((section) => (
          <section key={section.key} className={panelStyles}>
            <h2 className={`border-b border-line px-4 py-3 text-sm font-semibold ${section.tone}`}>
              {section.title} · {fmt.number(section.items.length)}
            </h2>
            <ul className="divide-y divide-line">
              {section.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <Link href={`/companies/${item.company.id}`} className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium hover:text-brand">{item.company.name}</p>
                      <ResultBadge result={item.result} label={t.results[item.result]} />
                    </div>
                    <p className="mt-0.5 truncate text-sm text-ink-soft">
                      {fmt.dayMonth(item.followUpOn)}
                      {item.callerName && ` · ${format(t.companies.by, { name: item.callerName })}`} · {item.notes}
                    </p>
                  </Link>
                  {item.company.phone && (
                    <a href={`tel:${item.company.phone}`} dir="ltr" className="hidden text-sm text-ink-soft hover:text-brand sm:block">
                      {item.company.phone}
                    </a>
                  )}
                  <WhatsAppLink phone={item.company.phone} label={t.nav.whatsapp} compact />
                  <FollowUpDoneButton callId={item.id} label={t.followUps.markDone} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
