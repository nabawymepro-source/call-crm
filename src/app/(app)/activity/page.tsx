import Link from "next/link";
import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { requireManager } from "@/server/session";
import { teamAttendance } from "@/server/data/attendance";
import { getFormatters, getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { parseDateTimeInput, startOfDayInZone, toDateInput } from "@/lib/time";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatTile } from "@/components/ui/StatTile";
import { buttonStyles, fieldStyles, tableStyles } from "@/components/ui/styles";
import { EndSessionButton } from "./EndSessionButton";

const DAY_MS = 24 * 60 * 60 * 1000;

function shiftDay(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function ActivityPage({ searchParams }: PageProps<"/activity">) {
  const manager = await requireManager();
  const tz = manager.viewer.timeZone;
  const today = toDateInput(new Date(), tz);
  const { date } = await searchParams;
  const requested = typeof date === "string" && parseDateTimeInput(date, tz) ? date : today;
  const selected = requested > today ? today : requested;
  const dayStart = startOfDayInZone(new Date(parseDateTimeInput(selected, tz)!.getTime() + DAY_MS / 2), tz);

  const [t, fmt, team] = await Promise.all([getT(), getFormatters(tz), teamAttendance(manager.viewer, dayStart)]);
  const isToday = selected === today;
  const activeNow = team.filter((p) => p.attendance?.activeSince).length;
  const checkedIn = team.filter((p) => p.attendance).length;
  const totalMs = team.reduce((sum, p) => sum + (p.attendance?.totalMs ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.activity.title}
        subtitle={t.activity.subtitle}
        actions={
          <form className="flex items-center gap-1">
            <Link href={`/activity?date=${shiftDay(selected, -1)}`} className={buttonStyles.ghost} aria-label={t.activity.previousDay}>
              <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
            </Link>
            <input
              type="date"
              name="date"
              defaultValue={selected}
              max={today}
              aria-label={t.activity.date}
              className={`${fieldStyles} w-auto py-2`}
            />
            <button type="submit" className={buttonStyles.secondary}>
              {t.activity.show}
            </button>
            {!isToday && (
              <Link href={`/activity?date=${shiftDay(selected, 1)}`} className={buttonStyles.ghost} aria-label={t.activity.nextDay}>
                <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
              </Link>
            )}
          </form>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {isToday && <StatTile label={t.activity.activeNowLabel} value={fmt.number(activeNow)} tone="good" />}
        <StatTile label={t.activity.checkedInLabel} value={`${fmt.number(checkedIn)} / ${fmt.number(team.length)}`} />
        <StatTile label={t.activity.teamTotal} value={fmt.duration(totalMs, t.attendance.duration)} />
      </div>

      <section className={tableStyles.wrap}>
        <table className={`${tableStyles.table} min-w-[640px]`}>
          <thead>
            <tr className={tableStyles.headRow}>
              <th className={tableStyles.head}>{t.activity.person}</th>
              <th className={tableStyles.head}>{t.activity.status}</th>
              <th className={tableStyles.head}>{t.activity.firstIn}</th>
              <th className={tableStyles.head}>{t.activity.lastOut}</th>
              <th className={tableStyles.head}>{t.activity.total}</th>
              <th className={tableStyles.head} />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {team.map((person) => {
              const a = person.attendance;
              return (
                <tr key={person.id} className={`${tableStyles.row} ${a ? "" : "[&_td]:text-ink-faint"}`}>
                  <td className={`${tableStyles.cell}`}>
                    <span className="font-medium text-ink">{person.name}</span>
                    <span className="ms-2 text-xs text-ink-faint">{t.roles[person.role]}</span>
                  </td>
                  <td className={`${tableStyles.cell}`}>
                    {a?.activeSince ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-good-soft px-2 py-0.5 text-xs font-medium text-good-ink">
                        <span className="size-1.5 rounded-full bg-good-ink" />
                        {format(t.activity.active, { time: fmt.time(a.activeSince) })}
                      </span>
                    ) : a ? (
                      <span className="rounded-md bg-idle-soft px-2 py-0.5 text-xs font-medium text-idle-ink">{t.activity.out}</span>
                    ) : (
                      <span className="text-xs">{t.activity.absent}</span>
                    )}
                    {a?.missingCheckOut && (
                      <span className="ms-2 inline-flex items-center gap-1 text-xs text-warn-ink">
                        <TriangleAlert className="size-3.5" aria-hidden />
                        {t.activity.missingCheckOut}
                      </span>
                    )}
                  </td>
                  <td className={`${tableStyles.cell} tabular-nums`}>{a?.firstIn ? fmt.time(a.firstIn) : "—"}</td>
                  <td className={`${tableStyles.cell} tabular-nums`}>{a?.lastOut ? fmt.time(a.lastOut) : "—"}</td>
                  <td className={`${tableStyles.cell}`}>
                    {a ? (
                      <>
                        <span className="font-semibold tabular-nums text-ink">{fmt.duration(a.totalMs, t.attendance.duration)}</span>
                        <span className="ms-2 text-xs text-ink-faint">
                          {format(t.activity.sessions, { count: fmt.number(a.sessions.length) })}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`${tableStyles.cell} text-end`}>
                    {a?.activeSince && person.id !== manager.id && (
                      <EndSessionButton userId={person.id} label={t.activity.endNow} />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
