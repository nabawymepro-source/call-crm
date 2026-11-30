import Link from "next/link";
import { ChevronLeft, Clock, ListChecks, Search } from "lucide-react";
import { requireUser } from "@/server/session";
import { listFollowUps, myDay } from "@/server/data/calls";
import { myCallListCount } from "@/server/data/call-list";
import { myAttendance } from "@/server/data/attendance";
import { getFormatters, getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { StatTile } from "@/components/ui/StatTile";
import { ResultBadge } from "@/components/ui/ResultBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { fieldStyles, panelStyles } from "@/components/ui/styles";

export default async function TodayPage() {
  const user = await requireUser();
  const [t, fmt, day, followUps, attendance] = await Promise.all([
    getT(),
    getFormatters(user.viewer.timeZone),
    myDay(user.viewer),
    listFollowUps({ ...user.viewer, role: "STAFF" }),
    myAttendance(user.viewer),
  ]);
  const callListCount = await myCallListCount(user.viewer);
  const due = [...followUps.overdue, ...followUps.today].slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-soft">{fmt.longDate(new Date())}</p>
          <h1 className="text-xl font-semibold">{format(t.today.greeting, { name: user.name })}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
            <Clock className="size-4" aria-hidden />
            {t.attendance.activeToday}:{" "}
            <span className="font-semibold text-ink tabular-nums">{fmt.duration(attendance?.totalMs ?? 0, t.attendance.duration)}</span>
            {attendance?.firstIn && <span>· {format(t.attendance.since, { time: fmt.time(attendance.firstIn) })}</span>}
          </p>
        </div>
      </div>

      <form action="/search" className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 stroke-[1.6] text-ink-faint" aria-hidden />
        <input name="q" type="search" placeholder={t.today.searchPlaceholder} className={`${fieldStyles} h-10 ps-9`} />
      </form>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={t.today.calls} value={fmt.number(day.stats.calls)} />
        <StatTile label={t.today.companies} value={fmt.number(day.stats.companies)} />
        <StatTile label={t.today.interested} value={fmt.number(day.stats.interested)} tone="good" />
        <StatTile label={t.today.followUpsDue} value={fmt.number(day.stats.followUpsDue)} tone="warn" />
      </div>
      {callListCount > 0 && (
        <Link
          href="/call-list"
          className="flex items-center justify-between gap-3 rounded-lg border border-brand-line bg-brand-soft px-3 py-2.5 text-sm text-brand-soft-ink hover:bg-selected"
        >
          <span className="flex items-center gap-2 font-medium">
            <ListChecks className="size-4" aria-hidden />
            {t.nav.callList}
          </span>
          <span className="tabular-nums">
            {t.today.callListCount}: <span className="font-semibold">{fmt.number(callListCount)}</span>
          </span>
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className={`${panelStyles} min-w-0 lg:col-span-3`}>
          <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">{t.today.myCalls}</h2>
          {day.calls.length === 0 ? (
            <EmptyState message={t.today.noCalls} />
          ) : (
            <ul className="divide-y divide-line">
              {day.calls.map((call) => (
                <li key={call.id}>
                  <Link href={`/companies/${call.company.id}`} className="flex items-start gap-3 px-4 py-3 hover:bg-surface-muted">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-medium">{call.company.name}</p>
                        <ResultBadge result={call.result} label={t.results[call.result]} />
                      </div>
                      <p className="mt-0.5 truncate text-sm text-ink-soft">
                        {fmt.time(call.calledAt)} · {call.notes}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${panelStyles} min-w-0 lg:col-span-2`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">{t.today.dueFollowUps}</h2>
            <Link href="/follow-ups" className="flex items-center gap-1 text-xs font-medium text-brand">
              {t.today.seeAll}
              <ChevronLeft className="size-3.5 ltr:rotate-180" aria-hidden />
            </Link>
          </div>
          {due.length === 0 ? (
            <EmptyState message={t.followUps.empty} />
          ) : (
            <ul className="divide-y divide-line">
              {due.map((item) => (
                <li key={item.id}>
                  <Link href={`/companies/${item.company.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-muted">
                    <span className="truncate font-medium">{item.company.name}</span>
                    <span className="shrink-0 text-sm text-ink-soft">{fmt.dayMonth(item.followUpOn)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
