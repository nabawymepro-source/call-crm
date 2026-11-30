import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { createCall, type CallInput } from "@/server/data/calls";
import { searchBeforeCall } from "@/server/data/search";
import { normalizeCompanyName } from "@/lib/company-name";

const run = Date.now().toString(36);
const tenantIds: string[] = [];
const COMPANY = `Nile Export ${run}`;
const BOB_NOTES = `secret price ${run} offered`;

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `search-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice, bob] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob-${run}`, Role.STAFF),
  ]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({
    id: u.id,
    role: u.role,
    timeZone: "Africa/Cairo",
    db: tenantDb({ tenantId: tenant.id, userId: u.id }),
  });
  return { tenant, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob), bobName: bob.name };
}

function input(overrides: Partial<CallInput> = {}): CallInput {
  return {
    company: { kind: "new", name: COMPANY },
    contact: { contactPerson: "Omar", phone: "+20 100 123 4567", email: null, country: null },
    calledAt: new Date(),
    result: CallResult.INTERESTED,
    notes: BOB_NOTES,
    productIds: [],
    otherProducts: null,
    followUpOn: null,
    ...overrides,
  };
}

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;
let nile: { companyId: string };
let quietCompanyId: string;

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
  nile = await createCall(a.bob, input());
  const quiet = await prisma.company.create({
    data: { tenantId: a.tenant.id, name: `Quiet Farms ${run}`, normalizedName: normalizeCompanyName(`Quiet Farms ${run}`) },
  });
  quietCompanyId = quiet.id;
  await createCall(b.alice, input({ notes: "tenant b notes" }));
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("search before calling, as staff", () => {
  it("says a company was called and when, but never by whom or what was said", async () => {
    const found = await searchBeforeCall(a.alice, COMPANY);
    expect(found.kind).toBe("staff");
    const hit = found.results.find((r) => r.id === nile.companyId)!;
    expect(hit.called).toBe(true);
    expect(hit.lastCalledAt).toBeInstanceOf(Date);
    expect(hit.calledByMe).toBe(false);
    expect(Object.keys(hit).sort()).toEqual(["calledByMe", "id", "lastCalledAt", "called", "name"].sort());
    const json = JSON.stringify(found);
    expect(json).not.toContain(a.bobName);
    expect(json).not.toContain(BOB_NOTES);
    expect(json).not.toContain(CallResult.INTERESTED);
  });

  it("finds a company by phone in any format", async () => {
    for (const phone of ["01001234567", "+201001234567", "٠١٠٠١٢٣٤٥٦٧"]) {
      const found = await searchBeforeCall(a.alice, phone);
      expect(found.results.map((r) => r.id)).toContain(nile.companyId);
    }
  });

  it("does not search other people's notes", async () => {
    const found = await searchBeforeCall(a.alice, BOB_NOTES);
    expect(found.results).toHaveLength(0);
  });

  it("marks a company nobody called as not called", async () => {
    const found = await searchBeforeCall(a.alice, `Quiet Farms ${run}`);
    const hit = found.results.find((r) => r.id === quietCompanyId)!;
    expect(hit.called).toBe(false);
    expect(hit.lastCalledAt).toBeNull();
  });

  it("tells the caller when they called it themselves", async () => {
    const found = await searchBeforeCall(a.bob, COMPANY);
    expect(found.results.find((r) => r.id === nile.companyId)?.calledByMe).toBe(true);
  });
});

describe("search before calling, as manager", () => {
  it("shows who called, the last result and notes, including notes search", async () => {
    const found = await searchBeforeCall(a.manager, BOB_NOTES);
    expect(found.kind).toBe("manager");
    if (found.kind !== "manager") return;
    const hit = found.results.find((r) => r.id === nile.companyId)!;
    expect(hit.callers).toEqual([a.bobName]);
    expect(hit.callCount).toBe(1);
    expect(hit.lastCall).toEqual({ result: CallResult.INTERESTED, notes: BOB_NOTES, callerName: a.bobName });
  });
});

describe("search tenant isolation", () => {
  it("never returns another tenant's company", async () => {
    const found = await searchBeforeCall(b.alice, COMPANY);
    expect(found.results.map((r) => r.id)).not.toContain(nile.companyId);
    expect(found.results).toHaveLength(1);
  });
});
