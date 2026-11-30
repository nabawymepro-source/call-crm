import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuditAction, CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { ManagerOnlyError } from "@/server/data/attendance";
import { createCall, deleteCall, dueFollowUpCount, type CallInput } from "@/server/data/calls";
import { deleteCompany, mergeCompanies } from "@/server/data/companies";
import { listAudit } from "@/server/data/audit";
import { whatsappNumber } from "@/lib/phone";

describe("WhatsApp numbers", () => {
  it("turns local and international formats into wa.me numbers", () => {
    expect(whatsappNumber("010 1234 5678")).toBe("201012345678");
    expect(whatsappNumber("+20 100 123 4567")).toBe("201001234567");
    expect(whatsappNumber("00966501234567")).toBe("966501234567");
    expect(whatsappNumber("+966 50 123 4567")).toBe("966501234567");
    expect(whatsappNumber("1001234567")).toBe("201001234567");
    expect(whatsappNumber("٠١٠٠٧٧٧٦٦٦٥")).toBe("201007776665");
    expect(whatsappNumber("123")).toBeNull();
    expect(whatsappNumber(null)).toBeNull();
  });
});

const run = Date.now().toString(36);
const tenantIds: string[] = [];

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `sf-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice, bob] = await Promise.all([user(`${label}-manager`, Role.MANAGER), user(`${label}-alice`, Role.STAFF), user(`${label}-bob`, Role.STAFF)]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({ id: u.id, role: u.role, timeZone: "Africa/Cairo", db: tenantDb({ tenantId: tenant.id, userId: u.id }) });
  return { tenant, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob) };
}

function input(overrides: Partial<CallInput> = {}): CallInput {
  return {
    company: { kind: "new", name: `Co ${run}` },
    contact: { contactPerson: null, phone: null, email: null, country: null },
    calledAt: new Date(),
    result: CallResult.INTERESTED,
    notes: "notes",
    productIds: [],
    otherProducts: null,
    followUpOn: null,
    ...overrides,
  };
}

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.auditEvent.deleteMany({ where });
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("follow-up badge", () => {
  it("counts due and overdue follow-ups, staff seeing only their own", async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await createCall(a.alice, input({ company: { kind: "new", name: `Due A ${run}` }, followUpOn: yesterday }));
    await createCall(a.alice, input({ company: { kind: "new", name: `Later A ${run}` }, followUpOn: nextWeek }));
    await createCall(a.bob, input({ company: { kind: "new", name: `Due B ${run}` }, followUpOn: new Date() }));
    expect(await dueFollowUpCount(a.alice)).toBe(1);
    expect(await dueFollowUpCount(a.bob)).toBe(1);
    expect(await dueFollowUpCount(a.manager)).toBe(2);
    expect(await dueFollowUpCount(b.manager)).toBe(0);
  });
});

describe("history of deletions", () => {
  it("records deleted calls, deleted companies and merges with who did it", async () => {
    const call = await createCall(a.alice, input({ company: { kind: "new", name: `Gone Call ${run}` }, notes: "secret notes" }));
    await deleteCall(a.manager, call.id);
    const dup = await createCall(a.bob, input({ company: { kind: "new", name: `Dup ${run}` } }));
    const keep = await createCall(a.bob, input({ company: { kind: "new", name: `Keep ${run}` } }));
    await mergeCompanies(a.manager, dup.companyId, keep.companyId);
    await deleteCompany(a.manager, keep.companyId);

    const events = await listAudit(a.manager);
    expect(events.map((e) => e.action)).toEqual([AuditAction.COMPANY_DELETED, AuditAction.COMPANY_MERGED, AuditAction.CALL_DELETED]);
    expect(events.every((e) => e.by === "a-manager")).toBe(true);
    expect(events[2]).toMatchObject({ subject: `Gone Call ${run}`, details: { caller: "a-alice", notes: "secret notes", result: CallResult.INTERESTED } });
    expect(events[1].details).toMatchObject({ into: `Keep ${run}`, movedCalls: 1 });
    expect(events[0].details).toMatchObject({ deletedCalls: 2 });
  });

  it("is for managers only and stays in the company account", async () => {
    await expect(listAudit(a.alice)).rejects.toBeInstanceOf(ManagerOnlyError);
    expect(await listAudit(b.manager)).toEqual([]);
  });
});
