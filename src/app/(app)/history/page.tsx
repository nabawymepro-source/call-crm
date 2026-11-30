import { AuditAction, type CallResult } from "@/generated/prisma/enums";
import { requireManager } from "@/server/session";
import { listAudit, type AuditDetails } from "@/server/data/audit";
import { getFormatters, getT, type Formatters } from "@/i18n/server";
import { format, type Dictionary } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { panelStyles, tableStyles } from "@/components/ui/styles";

function describe(action: AuditAction, subject: string, details: AuditDetails, t: Dictionary, fmt: Formatters) {
  const h = t.history;
  const count = (value: string | number | null) => fmt.number(Number(value ?? 0));
  if (action === AuditAction.CALL_DELETED) {
    const result = details.result as CallResult | null;
    return {
      title: format(h.callDeleted, { subject }),
      detail: format(h.callDetails, {
        result: result ? t.results[result] : "",
        date: details.calledAt ? fmt.dateTime(new Date(String(details.calledAt))) : "",
        caller: String(details.caller ?? ""),
      }),
      note: details.notes ? String(details.notes) : null,
    };
  }
  if (action === AuditAction.DEAL_DELETED) {
    return {
      title: format(h.dealDeleted, { subject, title: String(details.title ?? "") }),
      detail: format(h.dealDetails, {
        total: String(details.total ?? ""),
        payments: count(details.payments),
        containers: count(details.containers),
      }),
      note: null,
    };
  }
  if (action === AuditAction.COMPANY_MERGED) {
    return {
      title: format(h.companyMerged, { subject, into: String(details.into ?? "") }),
      detail: format(h.movedCalls, { count: count(details.movedCalls) }),
      note: null,
    };
  }
  return {
    title: format(h.companyDeleted, { subject }),
    detail: format(h.deletedCalls, { count: count(details.deletedCalls) }),
    note: null,
  };
}

export default async function HistoryPage() {
  const manager = await requireManager();
  const [t, fmt, events] = await Promise.all([getT(), getFormatters(manager.viewer.timeZone), listAudit(manager.viewer)]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t.history.title} subtitle={t.history.subtitle} />
      {events.length === 0 ? (
        <section className={panelStyles}>
          <EmptyState message={t.history.empty} />
        </section>
      ) : (
        <div className={tableStyles.wrap}>
          <table className={`${tableStyles.table} min-w-[640px]`}>
            <thead>
              <tr className={tableStyles.headRow}>
                <th className={`${tableStyles.head} w-40`}>{t.history.when}</th>
                <th className={`${tableStyles.head} w-40`}>{t.history.who}</th>
                <th className={tableStyles.head}>{t.history.what}</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const text = describe(event.action, event.subject, event.details, t, fmt);
                return (
                  <tr key={event.id} className={tableStyles.row}>
                    <td className={`${tableStyles.cell} align-top whitespace-nowrap`}>{fmt.dateTime(event.createdAt)}</td>
                    <td className={`${tableStyles.cell} align-top whitespace-nowrap`}>{event.by ?? "—"}</td>
                    <td className={`${tableStyles.cell} max-w-0 py-2`}>
                      <span className="block truncate font-medium text-ink">{text.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-ink-faint">{text.detail}</span>
                      {text.note && <span className="mt-0.5 block truncate text-xs text-ink-faint">{text.note}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
