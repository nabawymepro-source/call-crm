import { Role, WorkEndReason } from "@/generated/prisma/enums";
import { totalActiveMs, type Span } from "@/lib/attendance";
import { dayRangeInZone, startOfDayInZone } from "@/lib/time";
import { isManager, type Viewer } from "../viewer";

export class ManagerOnlyError extends Error {}

type SessionRow = { id: string; userId: string; startedAt: Date; endedAt: Date | null };

async function lastActivityAt(viewer: Viewer, userId: string, since: Date, until: Date) {
  const last = await viewer.db.call.findFirst({
    where: { userId, createdAt: { gte: since, lt: until } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return last?.createdAt ?? since;
}

async function forgottenSessionEnd(viewer: Viewer, session: SessionRow) {
  const { end: dayEnd } = dayRangeInZone(session.startedAt, viewer.timeZone);
  return lastActivityAt(viewer, session.userId, session.startedAt, dayEnd);
}

async function closeForgottenSessions(viewer: Viewer, userId: string, now: Date) {
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  const forgotten = await viewer.db.workSession.findMany({
    where: { userId, endedAt: null, startedAt: { lt: todayStart } },
    select: { id: true, userId: true, startedAt: true, endedAt: true },
  });
  for (const session of forgotten) {
    await viewer.db.workSession.update({
      where: { id: session.id },
      data: { endedAt: await forgottenSessionEnd(viewer, session), endReason: WorkEndReason.AUTO },
    });
  }
}

export async function checkIn(viewer: Viewer, now = new Date()) {
  await closeForgottenSessions(viewer, viewer.id, now);
  const open = await viewer.db.workSession.findFirst({
    where: { userId: viewer.id, endedAt: null },
    select: { id: true, startedAt: true },
  });
  if (open) return open;
  return viewer.db.workSession.create({
    data: { userId: viewer.id, startedAt: now } as never,
    select: { id: true, startedAt: true },
  });
}

export async function checkOut(viewer: Viewer, reason: WorkEndReason, now = new Date()) {
  await closeForgottenSessions(viewer, viewer.id, now);
  await viewer.db.workSession.updateMany({
    where: { userId: viewer.id, endedAt: null },
    data: { endedAt: now, endReason: reason },
  });
}

export async function endSessionsFor(viewer: Viewer, userId: string, now = new Date()) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can end other people's sessions");
  await closeForgottenSessions(viewer, userId, now);
  await viewer.db.workSession.updateMany({
    where: { userId, endedAt: null },
    data: { endedAt: now, endReason: WorkEndReason.MANUAL },
  });
}

export async function currentSession(viewer: Viewer, now = new Date()) {
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  return viewer.db.workSession.findFirst({
    where: { userId: viewer.id, endedAt: null, startedAt: { gte: todayStart } },
    select: { id: true, startedAt: true },
  });
}

export type DayAttendance = {
  userId: string;
  firstIn: Date | null;
  lastOut: Date | null;
  activeSince: Date | null;
  totalMs: number;
  missingCheckOut: boolean;
  sessions: { startedAt: Date; endedAt: Date | null; endReason: WorkEndReason | null }[];
};

async function attendanceFor(viewer: Viewer, userIds: string[] | null, day: Date, now: Date) {
  const { start, end } = dayRangeInZone(day, viewer.timeZone);
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  const sessions = await viewer.db.workSession.findMany({
    where: {
      ...(userIds ? { userId: { in: userIds } } : {}),
      startedAt: { lt: end },
      OR: [{ endedAt: null }, { endedAt: { gt: start } }],
    },
    orderBy: { startedAt: "asc" },
    select: { id: true, userId: true, startedAt: true, endedAt: true, endReason: true },
  });

  const byUser = new Map<string, DayAttendance>();
  const spansByUser = new Map<string, Span[]>();

  for (const session of sessions) {
    const isOpenToday = session.endedAt === null && session.startedAt >= todayStart;
    const forgotten = session.endedAt === null && !isOpenToday;
    const effectiveEnd = session.endedAt ?? (isOpenToday ? now : await forgottenSessionEnd(viewer, session));

    const entry =
      byUser.get(session.userId) ??
      ({
        userId: session.userId,
        firstIn: null,
        lastOut: null,
        activeSince: null,
        totalMs: 0,
        missingCheckOut: false,
        sessions: [],
      } satisfies DayAttendance);

    entry.firstIn = entry.firstIn ?? session.startedAt;
    entry.sessions.push({ startedAt: session.startedAt, endedAt: session.endedAt, endReason: session.endReason });
    if (isOpenToday) entry.activeSince = session.startedAt;
    if (forgotten || session.endReason === WorkEndReason.AUTO) entry.missingCheckOut = true;
    if (!isOpenToday) entry.lastOut = effectiveEnd;

    byUser.set(session.userId, entry);
    spansByUser.set(session.userId, [...(spansByUser.get(session.userId) ?? []), { start: session.startedAt, end: effectiveEnd }]);
  }

  for (const [userId, entry] of byUser) {
    entry.totalMs = totalActiveMs(spansByUser.get(userId) ?? [], start, end);
    if (entry.activeSince) entry.lastOut = null;
  }
  return byUser;
}

export async function myAttendance(viewer: Viewer, day = new Date(), now = new Date()) {
  const map = await attendanceFor(viewer, [viewer.id], day, now);
  return map.get(viewer.id) ?? null;
}

export async function teamAttendance(viewer: Viewer, day = new Date(), now = new Date()) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can see team attendance");
  const [people, map] = await Promise.all([
    viewer.db.user.findMany({
      where: { active: true },
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: { id: true, name: true, role: true },
    }),
    attendanceFor(viewer, null, day, now),
  ]);
  return people
    .map((person) => ({ ...person, attendance: map.get(person.id) ?? null }))
    .sort((a, b) => Number(Boolean(b.attendance?.activeSince)) - Number(Boolean(a.attendance?.activeSince)) || roleOrder(a.role) - roleOrder(b.role));
}

function roleOrder(role: Role) {
  return role === Role.STAFF ? 0 : 1;
}
