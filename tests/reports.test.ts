import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { createCall, type CallInput } from "@/server/data/calls";
import { ManagerOnlyError } from "@/server/data/attendance";
import {
  companiesCsv,
  parseReportFilters,
  reportCompanies,
  teamReport,
  type ReportFilters,
} from "@/server/data/reports";
import { parseDateTimeInput } from "@/lib/time";

const TZ = "Africa/Cairo";
const run = Date.now().toString(36);
const DAY = "2026-11-10";
const PREV_DAY = "2026-11-09";
const tenantIds: string[] = [];

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `rep-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice, bob] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob`, Role.STAFF),
  ]);
  const [lemon, potato] = await Promise.all([
    prisma.product.create({ data: { tenantId: tenant.id, name: `Lemon ${label}` } }),
    prisma.product.create({ data: { tenantId: tenant.id, name: `Potato ${label}` } }),
  ]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({
    id: u.id,
    role: u.role,
    timeZone: TZ,
    db: tenantDb({ tenantId: tenant.id, userId: u.id }),
  });
  return { tenant, lemon, potato, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob) };
}

const at = (date: string, time: string) => parseDateTimeInput(`${date}T${time}`, TZ)!;

function input(overrides: Partial<CallInput>): CallInput {
  return {
    company: { kind: "new", name: `Co ${run}` },
    contact: { contactPerson: null, phone: null, email: null, country: null },
    calledAt: at(DAY, "10:00"),
    result: CallResult.INTERESTED,
    notes: "notes",
    productIds: [],
    otherProducts: null,
    followUpOn: null,
    ...overrides,
  };
}

const filters = (overrides: Partial<ReportFilters> = {}): ReportFilters => ({
  from: DAY,
  to: DAY,
  userId: null,
  productId: null,
  result: null,
  ...overrides,
});

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;
let nileId: string;
let deltaId: string;

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
  const nile = await createCall(
    a.alice,
    input({ company: { kind: "new", name: `Nile ${run}` }, productIds: [a.lemon.id], calledAt: at(DAY, "09:00") }),
  );
  nileId = nile.companyId;
  await createCall(
    a.alice,
    input({ company: { kind: "existing", companyId: nileId }, result: CallResult.NO_ANSWER, calledAt: at(DAY, "23:30") }),
  );
  const delta = await createCall(
    a.bob,
    input({
      company: { kind: "new", name: `Delta, "Farms" ${run}` },
      result: CallResult.NOT_INTERESTED,
      productIds: [a.lemon.id],
      notes: "=cmd|' /C calc'!A0",
      calledAt: at(DAY, "00:30"),
    }),
  );
  deltaId = delta.companyId;
  await createCall(a.bob, input({ company: { kind: "new", name: `Old ${run}` }, productIds: [a.potato.id], calledAt: at(PREV_DAY, "12:00") }));
  await createCall(b.alice, input({ calledAt: at(DAY, "11:00") }));
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.product.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("team report", () => {
  it("counts calls, companies and results for the day in the tenant's time zone", async () => {
    const report = await teamReport(a.manager, filters());
    expect(report.totals).toEqual({ calls: 3, companies: 2, interested: 1, notInterested: 1, other: 1 });
    expect(report.previous.calls).toBe(1);
    expect(report.series).toHaveLength(1);
  });

  it("breaks the numbers down per person", async () => {
    const report = await teamReport(a.manager, filters());
    const alice = report.staff.find((s) => s.id === a.alice.id)!;
    const bob = report.staff.find((s) => s.id === a.bob.id)!;
    expect([alice.calls, alice.companies, alice.interested, alice.other]).toEqual([2, 1, 1, 1]);
    expect([bob.calls, bob.notInterested]).toEqual([1, 1]);
  });

  it("counts a company as interested in a product even when it rejected the main offer", async () => {
    const report = await teamReport(a.manager, filters());
    expect(report.productInterest.get(a.lemon.id)).toBe(2);
    expect(report.productInterest.get(a.potato.id)).toBeUndefined();
  });

  it("filters by product, person and result", async () => {
    expect((await teamReport(a.manager, filters({ productId: a.lemon.id }))).totals.calls).toBe(2);
    const bobTwoDays = await teamReport(a.manager, filters({ from: PREV_DAY, userId: a.bob.id }));
    expect(bobTwoDays.totals.calls).toBe(2);
    expect(bobTwoDays.staff.map((s) => s.id)).toEqual([a.bob.id]);
    expect(bobTwoDays.series).toHaveLength(2);
    expect((await teamReport(a.manager, filters({ from: PREV_DAY, result: CallResult.INTERESTED }))).totals.calls).toBe(2);
  });

  it("lists companies interested in a product for export", async () => {
    const rows = await reportCompanies(a.manager, filters({ productId: a.lemon.id }));
    expect(rows.map((r) => r.id).sort()).toEqual([nileId, deltaId].sort());
    const nile = rows.find((r) => r.id === nileId)!;
    expect(nile.callCount).toBe(1);
    expect(nile.products).toEqual([`Lemon a`]);
  });

  it("is for managers only", async () => {
    await expect(teamReport(a.alice, filters())).rejects.toBeInstanceOf(ManagerOnlyError);
    await expect(reportCompanies(a.bob, filters())).rejects.toBeInstanceOf(ManagerOnlyError);
  });

  it("never includes another tenant's calls", async () => {
    const report = await teamReport(a.manager, filters());
    expect(report.staff.some((s) => s.id === b.alice.id)).toBe(false);
    const other = await teamReport(b.manager, filters());
    expect(other.totals.calls).toBe(1);
  });
});

describe("CSV export", () => {
  it("escapes commas, quotes and spreadsheet formulas and starts with a BOM", async () => {
    const rows = await reportCompanies(a.manager, filters({ productId: a.lemon.id }));
    const csv = companiesCsv(rows, ["Company", "c", "p", "e", "co", "n", "d", "r", "by", "pr", "notes"], (d) => d.toISOString(), (r) => r);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain(`"Delta, ""Farms"" ${run}"`);
    expect(csv).toContain(`'=cmd|' /C calc'!A0`);
    expect(csv).not.toMatch(/,=cmd/);
  });
});

describe("filter parsing", () => {
  const now = new Date("2026-11-30T10:00:00Z");
  it("defaults to today and ignores bad values", () => {
    expect(parseReportFilters({ from: "nope", result: "WINNER" }, TZ, now)).toEqual(filters({ from: "2026-11-30", to: "2026-11-30" }));
  });
  it("swaps reversed dates and stops at today", () => {
    expect(parseReportFilters({ from: "2026-11-20", to: "2026-11-10" }, TZ, now)).toMatchObject({ from: "2026-11-10", to: "2026-11-20" });
    expect(parseReportFilters({ from: "2026-11-25", to: "2027-01-01" }, TZ, now)).toMatchObject({ to: "2026-11-30" });
  });
});
