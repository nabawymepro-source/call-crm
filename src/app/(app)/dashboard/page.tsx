import Link from "next/link";
import { Download } from "lucide-react";
import { CallResult } from "@/generated/prisma/enums";
import { requireManager } from "@/server/session";
import { parseReportFilters, reportCompanies, teamReport } from "@/server/data/reports";
import { teamAttendance } from "@/server/data/attendance";
import { listProducts } from "@/server/data/products";
import { getFormatters, getT, type Formatters } from "@/i18n/server";
import { format, type Dictionary } from "@/i18n/dictionaries";
import { toDateInput } from "@/lib/time";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sparkline } from "@/components/ui/Sparkline";
import { CompanyMark } from "@/components/company/CompanyRecord";
import { buttonStyles, panelStyles, sectionLabelStyles, tableStyles } from "@/components/ui/styles";
import { DashboardFilters } from "./DashboardFilters";

function shift(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function percent(part: number, whole: number) {
  return whole === 0 ? 0 : part / whole;
}

function Metric({
  label,
  value,
  previous,
  series,
  tone,
  footnote,
  t,
  fmt,
}: {
  label: string;
  value: number;
  previous: number;
  series: number[];
  tone?: "good" | "bad";
  footnote?: string;
  t: Dictionary["dashboard"];
  fmt: Formatters;
}) {
  const change = previous === 0 ? null : (value - previous) / previous;
  const deltaText =
    change === null || change === 0
      ? value === previous
        ? t.noChange
        : null
      : format(t.vsPrevious, { delta: fmt.signedPercent(change) });
  const color = tone === "good" ? "text-good-ink" : tone === "bad" ? "text-bad-ink" : "text-ink";

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface px-3 py-2.5">
      <p className="text-xs font-semibold text-ink-faint">{label}</p>
      <div className="flex items-end justify-between gap-2">
        <p className={`text-xl font-semibold tabular-nums ${color}`}>{fmt.number(value)}</p>
        <Sparkline values={series} />
      </div>
      <p className="truncate text-xs text-ink-faint">{footnote ?? deltaText ?? " "}</p>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const manager = await requireManager();
  const tz = manager.viewer.timeZone;
  const filters = parseReportFilters(await searchParams, tz);
  const today = toDateInput(new Date(), tz);
  const singleDay = filters.from === filters.to;

  const [t, fmt, report, companies, products, attendance] = await Promise.all([
    getT(),
    getFormatters(tz),
    teamReport(manager.viewer, filters),
    reportCompanies(manager.viewer, filters),
    listProducts(manager.viewer, { includeInactive: true }),
    singleDay ? teamAttendance(manager.viewer, new Date(`${filters.from}T12:00:00Z`)) : null,
  ]);
  const d = t.dashboard;
  const attendanceById = new Map((attendance ?? []).map((p) => [p.id, p.attendance]));
  const { totals, previous, series } = report;
  const monthStart = `${today.slice(0, 8)}01`;
  const productRows = products
    .map((p) => ({ ...p, count: report.productInterest.get(p.id) ?? 0 }))
    .filter((p) => p.count > 0 || p.active)
    .sort((a, b) => b.count - a.count);
  const maxProduct = Math.max(1, ...productRows.map((p) => p.count));
  const exportQuery = new URLSearchParams(
    Object.entries({ ...filters }).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""),
  ).toString();

  return (
    <div className="flex flex-col gap-5">
      <DashboardFilters
        today={today}
        presets={[
          { label: d.today, from: today, to: today },
          { label: d.yesterday, from: shift(today, -1), to: shift(today, -1) },
          { label: d.last7, from: shift(today, -6), to: today },
          { label: d.thisMonth, from: monthStart, to: today },
          { label: d.last12Months, from: shift(today, -364), to: today },
        ]}
        staff={report.staff.map((s) => ({ value: s.id, label: s.name }))}
        products={products.map((p) => ({ value: p.id, label: p.name }))}
        results={Object.values(CallResult).map((r) => ({ value: r, label: t.results[r] }))}
        labels={d}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label={d.calls} value={totals.calls} previous={previous.calls} series={series.map((s) => s.calls)} t={d} fmt={fmt} />
        <Metric
          label={d.companies}
          value={totals.companies}
          previous={previous.companies}
          series={series.map((s) => s.companies)}
          t={d}
          fmt={fmt}
        />
        <Metric
          label={d.interested}
          value={totals.interested}
          previous={previous.interested}
          series={series.map((s) => s.interested)}
          tone="good"
          footnote={totals.calls ? format(d.share, { percent: fmt.percent(percent(totals.interested, totals.calls)) }) : undefined}
          t={d}
          fmt={fmt}
        />
        <Metric
          label={d.notInterested}
          value={totals.notInterested}
          previous={previous.notInterested}
          series={series.map((s) => s.notInterested)}
          tone="bad"
          footnote={totals.other ? format(d.other, { count: fmt.number(totals.other) }) : undefined}
          t={d}
          fmt={fmt}
        />
      </div>

      <section className="flex flex-col gap-2">
        <h2 className={sectionLabelStyles}>{d.team}</h2>
        <div className={tableStyles.wrap}>
          <table className={`${tableStyles.table} min-w-[640px]`}>
            <thead>
              <tr className={tableStyles.headRow}>
                <th className={tableStyles.head}>{d.person}</th>
                <th className={tableStyles.head}>{d.calls}</th>
                <th className={tableStyles.head}>{d.companies}</th>
                <th className={tableStyles.head}>{d.interested}</th>
                <th className={tableStyles.head}>{d.notInterested}</th>
                <th className={tableStyles.head}>{d.otherResults}</th>
                {singleDay && <th className={tableStyles.head}>{d.activeTime}</th>}
              </tr>
            </thead>
            <tbody>
              {report.staff.map((person) => {
                const a = attendanceById.get(person.id);
                return (
                  <tr key={person.id} className={tableStyles.row}>
                    <td className={tableStyles.cell}>
                      <span className="flex items-center gap-2">
                        <span className="flex size-5 items-center justify-center rounded-full bg-brand-soft text-[10px] font-semibold text-brand-soft-ink">
                          {person.name.trim().charAt(0)}
                        </span>
                        <span className="font-medium">{person.name}</span>
                        {a?.activeSince && (
                          <span className="inline-flex items-center gap-1 text-xs text-good-ink">
                            <span className="size-1.5 rounded-full bg-good-ink" />
                            {format(t.attendance.activeSince, { time: fmt.time(a.activeSince) })}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className={`${tableStyles.cell} font-medium text-ink tabular-nums`}>{fmt.number(person.calls)}</td>
                    <td className={`${tableStyles.cell} tabular-nums`}>{fmt.number(person.companies)}</td>
                    <td className={`${tableStyles.cell} text-good-ink tabular-nums`}>{fmt.number(person.interested)}</td>
                    <td className={`${tableStyles.cell} tabular-nums`}>{fmt.number(person.notInterested)}</td>
                    <td className={`${tableStyles.cell} tabular-nums`}>{fmt.number(person.other)}</td>
                    {singleDay && (
                      <td className={`${tableStyles.cell} tabular-nums`}>{a ? fmt.duration(a.totalMs, t.attendance.duration) : "—"}</td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-2">
          <h2 className={sectionLabelStyles}>{d.interestByProduct}</h2>
          <div className={`${panelStyles} flex flex-col gap-3 p-3`}>
            {productRows.map((p) => (
              <div key={p.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </span>
                  <span className="font-medium tabular-nums">{fmt.number(p.count)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-canvas">
                  <div className="h-1.5 rounded-full" style={{ width: `${(p.count / maxProduct) * 100}%`, backgroundColor: p.color }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-2">
          <h2 className={sectionLabelStyles}>{d.latestCalls}</h2>
          <div className={panelStyles}>
            {report.recent.length === 0 ? (
              <EmptyState message={d.noCalls} />
            ) : (
              <ul className="divide-y divide-divider">
                {report.recent.map((call) => (
                  <li key={call.id}>
                    <Link href={`/companies?preview=${call.company.id}`} className="flex flex-col gap-0.5 px-3 py-2 hover:bg-surface-hover">
                      <span className="flex items-center gap-2 text-sm">
                        <span className="truncate font-medium">{call.company.name}</span>
                        <ResultBadge result={call.result} label={t.results[call.result]} />
                        <span className="ms-auto shrink-0 text-xs text-ink-faint">{fmt.dateTime(call.calledAt)}</span>
                      </span>
                      <span className="truncate text-xs text-ink-faint">
                        {call.callerName} · {call.notes}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className={sectionLabelStyles}>{d.companiesTable}</h2>
          {companies.length > 0 && (
            <a href={`/dashboard/export?${exportQuery}`} className={buttonStyles.secondary}>
              <Download aria-hidden />
              {d.exportCsv}
            </a>
          )}
        </div>
        {companies.length === 0 ? (
          <div className={panelStyles}>
            <EmptyState message={d.noCalls} />
          </div>
        ) : (
          <div className={tableStyles.wrap}>
            <table className={`${tableStyles.table} min-w-[800px]`}>
              <thead>
                <tr className={tableStyles.headRow}>
                  <th className={tableStyles.head}>{t.companies.name}</th>
                  <th className={tableStyles.head}>{t.companies.lastResult}</th>
                  <th className={tableStyles.head}>{d.calls}</th>
                  <th className={tableStyles.head}>{d.lastCall}</th>
                  <th className={tableStyles.head}>{d.by}</th>
                  <th className={tableStyles.head}>{d.products}</th>
                  <th className={`${tableStyles.head} w-[30%]`}>{d.notes}</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.id} className={tableStyles.row}>
                    <td className={tableStyles.cell}>
                      <Link href={`/companies?preview=${c.id}`} className="flex items-center gap-2 font-medium hover:underline">
                        <CompanyMark name={c.name} />
                        <span className="truncate">{c.name}</span>
                      </Link>
                    </td>
                    <td className={tableStyles.cell}>
                      <ResultBadge result={c.lastResult} label={t.results[c.lastResult]} />
                    </td>
                    <td className={`${tableStyles.cell} tabular-nums`}>{fmt.number(c.callCount)}</td>
                    <td className={`${tableStyles.cell} whitespace-nowrap`}>{fmt.date(c.lastCalledAt)}</td>
                    <td className={`${tableStyles.cell} whitespace-nowrap`}>{c.lastCaller}</td>
                    <td className={`${tableStyles.cell} max-w-0`}>
                      <span className="block truncate">{fmt.list(c.products)}</span>
                    </td>
                    <td className={`${tableStyles.cell} max-w-0`}>
                      <span className="block truncate" title={c.lastNotes}>
                        {c.lastNotes}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
