import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import {
  AccessDeniedError,
  createCall,
  deleteCall,
  getCallForEdit,
  InvalidReferenceError,
  listFollowUps,
  setFollowUpDone,
  updateCall,
  type CallInput,
} from "@/server/data/calls";
import { getCompanyWithHistory, listCompanies, suggestCompanies } from "@/server/data/companies";

const run = Date.now().toString(36);
const TZ = "Africa/Cairo";
const tenantIds: string[] = [];

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `calls-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice, bob] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob`, Role.STAFF),
  ]);
  const product = await prisma.product.create({ data: { tenantId: tenant.id, name: `Lemon ${label}` } });
  const viewer = (u: { id: string; role: Role }): Viewer => ({
    id: u.id,
    role: u.role,
    timeZone: TZ,
    db: tenantDb({ tenantId: tenant.id, userId: u.id }),
  });
  return { tenant, product, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob) };
}

function input(overrides: Partial<CallInput> = {}): CallInput {
  return {
    company: { kind: "new", name: `Nile Export ${run}` },
    contact: { contactPerson: "Omar", phone: "+20100000000", email: null, country: "Egypt" },
    calledAt: new Date(),
    result: CallResult.INTERESTED,
    notes: "Wants lemons for Europe",
    productIds: [],
    otherProducts: null,
    followUpOn: null,
    ...overrides,
  };
}

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;
let aliceCall: { id: string; companyId: string };
let bobCall: { id: string; companyId: string };
let otherTenantCall: { id: string; companyId: string };

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
  aliceCall = await createCall(a.alice, input({ productIds: [a.product.id], followUpOn: new Date(Date.now() - 86_400_000) }));
  bobCall = await createCall(
    a.bob,
    input({ company: { kind: "existing", companyId: aliceCall.companyId }, notes: "Bob's private notes" }),
  );
  otherTenantCall = await createCall(b.alice, input({ notes: "Tenant B secret" }));
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.auditEvent.deleteMany({ where });
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.product.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("staff privacy", () => {
  it("shows staff only their own calls in a company's history, without caller names", async () => {
    const history = await getCompanyWithHistory(a.alice, aliceCall.companyId);
    expect(history?.calls.map((c) => c.id)).toEqual([aliceCall.id]);
    expect(history?.calls[0].callerName).toBeNull();
    expect(JSON.stringify(history)).not.toContain("Bob's private notes");
  });

  it("shows managers every call with the caller's name", async () => {
    const history = await getCompanyWithHistory(a.manager, aliceCall.companyId);
    expect(history?.calls.map((c) => c.id).sort()).toEqual([aliceCall.id, bobCall.id].sort());
    expect(history?.calls.every((c) => c.callerName)).toBe(true);
  });

  it("counts only the staff member's own calls in the company list", async () => {
    const aliceList = (await listCompanies(a.alice)).companies;
    const managerList = (await listCompanies(a.manager)).companies;
    expect(aliceList.find((c) => c.id === aliceCall.companyId)?.callCount).toBe(1);
    expect(managerList.find((c) => c.id === aliceCall.companyId)?.callCount).toBe(2);
  });

  it("hides companies a staff member never called", async () => {
    const solo = await createCall(a.bob, input({ company: { kind: "new", name: `Delta Farms ${run}` } }));
    expect((await listCompanies(a.alice)).companies.some((c) => c.id === solo.companyId)).toBe(false);
    expect(await getCompanyWithHistory(a.alice, solo.companyId)).toBeNull();
  });

  it("does not let staff open, edit or close another person's call", async () => {
    expect(await getCallForEdit(a.alice, bobCall.id)).toBeNull();
    await expect(updateCall(a.alice, bobCall.id, input())).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(setFollowUpDone(a.alice, bobCall.id, true)).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it("lets only managers delete calls", async () => {
    await expect(deleteCall(a.alice, aliceCall.id)).rejects.toBeInstanceOf(AccessDeniedError);
    const temp = await createCall(a.alice, input({ company: { kind: "existing", companyId: aliceCall.companyId } }));
    await deleteCall(a.manager, temp.id);
    expect(await prisma.call.findUnique({ where: { id: temp.id } })).toBeNull();
  });

  it("shows staff only their own follow-ups", async () => {
    const aliceFollowUps = await listFollowUps(a.alice);
    expect(aliceFollowUps.overdue.map((c) => c.id)).toEqual([aliceCall.id]);
    expect(aliceFollowUps.overdue[0].callerName).toBeNull();
  });
});

describe("tenant isolation for calls", () => {
  it("never shows another tenant's companies, calls or suggestions", async () => {
    const managerList = (await listCompanies(a.manager)).companies;
    expect(managerList.some((c) => c.id === otherTenantCall.companyId)).toBe(false);
    expect(await getCompanyWithHistory(a.manager, otherTenantCall.companyId)).toBeNull();
    expect(await getCallForEdit(a.manager, otherTenantCall.id)).toBeNull();
    const suggestions = await suggestCompanies(a.manager, `Nile Export ${run}`);
    expect(suggestions.matches.every((m) => m.id !== otherTenantCall.companyId)).toBe(true);
  });

  it("refuses another tenant's company or product when logging a call", async () => {
    await expect(
      createCall(a.alice, input({ company: { kind: "existing", companyId: otherTenantCall.companyId } })),
    ).rejects.toBeInstanceOf(InvalidReferenceError);
    await expect(createCall(a.alice, input({ productIds: [b.product.id] }))).rejects.toBeInstanceOf(InvalidReferenceError);
  });

  it("stamps the caller, tenant and audit fields from the session", async () => {
    const call = await prisma.call.findUniqueOrThrow({ where: { id: aliceCall.id } });
    expect(call.userId).toBe(a.alice.id);
    expect(call.tenantId).toBe(a.tenant.id);
    expect(call.createdById).toBe(a.alice.id);
    const link = await prisma.callProduct.findFirstOrThrow({ where: { callId: aliceCall.id } });
    expect(link.tenantId).toBe(a.tenant.id);
  });
});

describe("duplicate detection", () => {
  it("flags an exact match despite spelling and legal-word differences", async () => {
    const created = await createCall(a.alice, input({ company: { kind: "new", name: `شركة الأمل ${run}` } }));
    const result = await suggestCompanies(a.bob, `الامل ${run}`);
    expect(result.exact?.id).toBe(created.companyId);
  });
});
