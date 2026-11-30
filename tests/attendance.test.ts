import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role, WorkEndReason } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import {
  checkIn,
  checkOut,
  currentSession,
  endSessionsFor,
  ManagerOnlyError,
  myAttendance,
  teamAttendance,
} from "@/server/data/attendance";
import { totalActiveMs } from "@/lib/attendance";
import { startOfDayInZone } from "@/lib/time";

const TZ = "Africa/Cairo";
const HOUR = 60 * 60 * 1000;
const run = Date.now().toString(36);
const tenantIds: string[] = [];

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `att-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice, bob] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob`, Role.STAFF),
  ]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({
    id: u.id,
    role: u.role,
    timeZone: TZ,
    db: tenantDb({ tenantId: tenant.id, userId: u.id }),
  });
  return { tenant, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob) };
}

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;
const now = new Date();
const todayStart = startOfDayInZone(now, TZ);
const yesterdayStart = startOfDayInZone(new Date(todayStart.getTime() - 12 * HOUR), TZ);

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.workSession.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("active time math", () => {
  it("adds sessions, merges overlaps and clips to the day", () => {
    const day0 = new Date("2026-11-30T00:00:00Z");
    const day1 = new Date("2026-12-01T00:00:00Z");
    const at = (h: number) => new Date(day0.getTime() + h * HOUR);
    const spans = [
      { start: at(-2), end: at(1) },
      { start: at(9), end: at(12) },
      { start: at(11), end: at(13) },
      { start: at(15), end: at(17) },
    ];
    expect(totalActiveMs(spans, day0, day1)).toBe((1 + 4 + 2) * HOUR);
  });
});

describe("check in and out", () => {
  it("keeps one open session however often someone checks in", async () => {
    const first = await checkIn(a.alice, now);
    const second = await checkIn(a.alice, new Date(now.getTime() + 1000));
    expect(second.id).toBe(first.id);
    expect((await currentSession(a.alice, now))?.id).toBe(first.id);
  });

  it("ends the session with the reason given", async () => {
    await checkOut(a.alice, WorkEndReason.SIGN_OUT, new Date(now.getTime() + 2000));
    const sessions = await prisma.workSession.findMany({ where: { userId: a.alice.id } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].endReason).toBe(WorkEndReason.SIGN_OUT);
    expect(await currentSession(a.alice, now)).toBeNull();
  });

  it("closes a forgotten session at the person's last activity that day", async () => {
    const started = new Date(yesterdayStart.getTime() + 9 * HOUR);
    const lastCall = new Date(yesterdayStart.getTime() + 13 * HOUR);
    await prisma.workSession.create({ data: { tenantId: a.tenant.id, userId: a.bob.id, startedAt: started } });
    const company = await prisma.company.create({ data: { tenantId: a.tenant.id, name: `Co ${run}`, normalizedName: `co ${run}` } });
    await prisma.call.create({
      data: {
        tenantId: a.tenant.id,
        companyId: company.id,
        userId: a.bob.id,
        calledAt: lastCall,
        createdAt: lastCall,
        result: CallResult.NO_ANSWER,
        notes: "x",
      },
    });

    const yesterday = await myAttendance(a.bob, yesterdayStart, now);
    expect(yesterday?.missingCheckOut).toBe(true);
    expect(yesterday?.totalMs).toBe(4 * HOUR);
    expect(yesterday?.activeSince).toBeNull();

    await checkIn(a.bob, now);
    const closed = await prisma.workSession.findFirstOrThrow({ where: { userId: a.bob.id, startedAt: started } });
    expect(closed.endedAt?.getTime()).toBe(lastCall.getTime());
    expect(closed.endReason).toBe(WorkEndReason.AUTO);
    expect((await currentSession(a.bob, now))?.startedAt.getTime()).toBe(now.getTime());
  });

  it("counts an open session up to now", async () => {
    const later = new Date(now.getTime() + 30 * 60 * 1000);
    const today = await myAttendance(a.bob, now, later);
    expect(today?.activeSince?.getTime()).toBe(now.getTime());
    expect(today?.totalMs).toBe(30 * 60 * 1000);
  });
});

describe("team activity privacy", () => {
  it("lets only managers see the team or end someone's session", async () => {
    await expect(teamAttendance(a.alice)).rejects.toBeInstanceOf(ManagerOnlyError);
    await expect(endSessionsFor(a.alice, a.bob.id)).rejects.toBeInstanceOf(ManagerOnlyError);
  });

  it("shows managers their own team only, with who is active now", async () => {
    await checkIn(b.alice, now);
    const team = await teamAttendance(a.manager, now, now);
    const ids = team.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining([a.alice.id, a.bob.id, a.manager.id]));
    expect(ids).not.toContain(b.alice.id);
    expect(team.find((p) => p.id === a.bob.id)?.attendance?.activeSince).toBeTruthy();
  });

  it("lets a manager end a staff member's session", async () => {
    await endSessionsFor(a.manager, a.bob.id, new Date(now.getTime() + 1000));
    expect(await currentSession(a.bob, now)).toBeNull();
  });
});
