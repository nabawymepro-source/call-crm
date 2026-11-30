import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { ManagerOnlyError } from "@/server/data/attendance";
import { createCall } from "@/server/data/calls";
import { assignCompanies, distributeCompanies, myCallList, myCallListCount, teamCallList } from "@/server/data/call-list";
import { normalizeCompanyName } from "@/lib/company-name";

const run = Date.now().toString(36);
const tenantIds: string[] = [];

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `cl-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role, active = true) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, active, passwordHash: "x" } });
  const [manager, alice, bob, gone] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob`, Role.STAFF),
    user(`${label}-gone`, Role.STAFF, false),
  ]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({ id: u.id, role: u.role, timeZone: "Africa/Cairo", db: tenantDb({ tenantId: tenant.id, userId: u.id }) });
  const companies = await Promise.all(
    Array.from({ length: 5 }, (_, i) =>
      prisma.company.create({ data: { tenantId: tenant.id, name: `${label} Co ${i} ${run}`, normalizedName: normalizeCompanyName(`${label} Co ${i} ${run}`) } }),
    ),
  );
  return { tenant, companies, gone, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob) };
}

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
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

const ids = (list: { id: string }[]) => list.map((c) => c.id).sort();

describe("call list", () => {
  it("splits companies evenly between the chosen people", async () => {
    expect(await distributeCompanies(a.manager, ids(a.companies), [a.alice.id, a.bob.id])).toBe(5);
    const counts = [await myCallListCount(a.alice), await myCallListCount(a.bob)].sort();
    expect(counts).toEqual([2, 3]);
  });

  it("shows staff only their own uncalled companies", async () => {
    const aliceList = (await myCallList(a.alice)).companies;
    const bobList = (await myCallList(a.bob)).companies;
    expect(aliceList.some((c) => bobList.some((d) => d.id === c.id))).toBe(false);
  });

  it("drops a company from the list once anyone calls it", async () => {
    const [first] = (await myCallList(a.alice)).companies;
    await createCall(a.bob, {
      company: { kind: "existing", companyId: first.id },
      contact: { contactPerson: null, phone: null, email: null, country: null },
      calledAt: new Date(),
      result: CallResult.NO_ANSWER,
      notes: "tried",
      productIds: [],
      otherProducts: null,
      followUpOn: null,
    });
    expect((await myCallList(a.alice)).companies.some((c) => c.id === first.id)).toBe(false);
  });

  it("lets managers filter, count, assign and unassign", async () => {
    const all = await teamCallList(a.manager, "all");
    expect(all.total).toBe(4);
    const [target] = all.companies;
    await assignCompanies(a.manager, [target.id], null);
    const unassigned = await teamCallList(a.manager, "unassigned");
    expect(ids(unassigned.companies)).toEqual([target.id]);
    expect(unassigned.unassigned).toBe(1);
    await assignCompanies(a.manager, [target.id], a.alice.id);
    expect((await teamCallList(a.manager, a.alice.id)).companies.map((c) => c.id)).toContain(target.id);
  });

  it("refuses staff, inactive people and people from another account", async () => {
    await expect(teamCallList(a.alice, "all")).rejects.toBeInstanceOf(ManagerOnlyError);
    await expect(assignCompanies(a.alice, ids(a.companies), a.alice.id)).rejects.toBeInstanceOf(ManagerOnlyError);
    await expect(assignCompanies(a.manager, ids(a.companies), a.gone.id)).rejects.toMatchObject({ code: "unknownPerson" });
    await expect(assignCompanies(a.manager, ids(a.companies), b.alice.id)).rejects.toMatchObject({ code: "unknownPerson" });
  });

  it("never touches another account's companies", async () => {
    expect(await assignCompanies(a.manager, ids(b.companies), a.alice.id)).toBe(0);
    expect(await myCallListCount(b.alice)).toBe(0);
    const other = await prisma.company.findMany({ where: { tenantId: b.tenant.id, assignedToId: { not: null } } });
    expect(other).toHaveLength(0);
  });
});
