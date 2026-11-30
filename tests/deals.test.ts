import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, ContainerStatus, DealStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { ManagerOnlyError } from "@/server/data/attendance";
import { createCall } from "@/server/data/calls";
import {
  addContainer,
  addPayment,
  companiesWithDeals,
  createDeal,
  deleteDeal,
  deletePayment,
  getDeal,
  listDeals,
  overduePaymentCount,
  overduePayments,
  setPaymentPaid,
  summarizeDeal,
  updateContainer,
  updateDeal,
  type DealInput,
} from "@/server/data/deals";
import { parseAmount } from "@/lib/money";

const run = Date.now().toString(36);
const tenantIds: string[] = [];
const DAY = 24 * 60 * 60 * 1000;

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `dl-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice, bob] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob`, Role.STAFF),
  ]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({ id: u.id, role: u.role, timeZone: "Africa/Cairo", db: tenantDb({ tenantId: tenant.id, userId: u.id }) });
  return { tenant, manager: viewer(manager), alice: viewer(alice), bob: viewer(bob) };
}

let a: Awaited<ReturnType<typeof makeTenant>>;
let b: Awaited<ReturnType<typeof makeTenant>>;
let companyId: string;
let callId: string;

function deal(overrides: Partial<DealInput> = {}): DealInput {
  return {
    companyId,
    callId: null,
    ownerId: null,
    title: "Potatoes, 3 containers",
    totalAmount: 30000,
    currency: "USD",
    status: DealStatus.ACTIVE,
    notes: null,
    ...overrides,
  };
}

beforeAll(async () => {
  a = await makeTenant("a");
  b = await makeTenant("b");
  const call = await createCall(a.alice, {
    company: { kind: "new", name: `Deal Co ${run}` },
    contact: { contactPerson: null, phone: null, email: null, country: null },
    calledAt: new Date(),
    result: CallResult.INTERESTED,
    notes: "wants potatoes",
    productIds: [],
    otherProducts: null,
    followUpOn: null,
  });
  companyId = call.companyId;
  callId = call.id;
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.container.deleteMany({ where });
  await prisma.payment.deleteMany({ where });
  await prisma.deal.deleteMany({ where });
  await prisma.auditEvent.deleteMany({ where });
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("deal money", () => {
  it("adds up paid, remaining, unscheduled and overdue amounts", () => {
    const today = new Date("2026-06-10T00:00:00Z");
    const summary = summarizeDeal("1000.10", [
      { id: "1", amount: "300.05", dueOn: new Date("2026-06-01"), paidAt: new Date("2026-06-01") },
      { id: "2", amount: "200.02", dueOn: new Date("2026-06-05"), paidAt: null },
      { id: "3", amount: "100", dueOn: new Date("2026-06-20"), paidAt: null },
    ], today);
    expect(summary).toMatchObject({
      total: 1000.1,
      paid: 300.05,
      remaining: 700.05,
      unscheduled: 400.03,
      openInstallments: 2,
      overdueCount: 1,
      overdueAmount: 200.02,
    });
    expect(summary.nextDue?.amount).toBe(200.02);
  });

  it("reads amounts typed with Arabic digits and separators", () => {
    expect(parseAmount("١٢٬٥٠٠٫٥")).toBe(12500.5);
    expect(parseAmount("12,500")).toBe(12500);
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("1.234")).toBeNull();
  });
});

describe("deals", () => {
  it("opens a deal from a call and marks the company", async () => {
    const created = await createDeal(a.alice, deal({ callId }));
    const found = await getDeal(a.alice, created.id);
    expect(found?.owner.id).toBe(a.alice.id);
    expect(found?.callId).toBe(callId);
    expect((await companiesWithDeals(a.manager, [companyId])).has(companyId)).toBe(true);
  });

  it("refuses a call from another company or one the person can't see", async () => {
    const other = await createCall(a.bob, {
      company: { kind: "existing", companyId },
      contact: { contactPerson: null, phone: null, email: null, country: null },
      calledAt: new Date(),
      result: CallResult.INTERESTED,
      notes: "bob's call",
      productIds: [],
      otherProducts: null,
      followUpOn: null,
    });
    await expect(createDeal(a.alice, deal({ callId: other.id }))).rejects.toMatchObject({ code: "unknownCall" });
    await expect(createDeal(b.alice, deal())).rejects.toMatchObject({ code: "unknownCompany" });
  });

  it("shows staff only their own deals and managers all of them", async () => {
    const bobs = await createDeal(a.bob, deal({ title: "Lemons" }));
    expect((await listDeals(a.alice)).some((d) => d.id === bobs.id)).toBe(false);
    expect((await listDeals(a.manager)).some((d) => d.id === bobs.id)).toBe(true);
    expect(await getDeal(a.alice, bobs.id)).toBeNull();
    await expect(updateDeal(a.alice, bobs.id, { ...deal(), title: "stolen" })).rejects.toMatchObject({ code: "notFound" });
    await expect(addPayment(a.alice, bobs.id, { amount: 1, dueOn: new Date(), paidAt: null, notes: null })).rejects.toMatchObject({ code: "notFound" });
    expect(await getDeal(b.manager, bobs.id)).toBeNull();
  });

  it("lets a manager hand a deal to someone else, but not staff", async () => {
    const created = await createDeal(a.alice, deal({ ownerId: a.bob.id }));
    expect((await getDeal(a.manager, created.id))?.owner.id).toBe(a.alice.id);
    await updateDeal(a.manager, created.id, { ...deal(), ownerId: a.bob.id });
    expect((await getDeal(a.manager, created.id))?.owner.id).toBe(a.bob.id);
    await expect(updateDeal(a.manager, created.id, { ...deal(), ownerId: b.alice.id })).rejects.toMatchObject({ code: "unknownOwner" });
  });
});

describe("payments", () => {
  it("tracks overdue payments until they are paid", async () => {
    const created = await createDeal(a.alice, deal({ title: "Strawberries", totalAmount: 1000 }));
    const late = await addPayment(a.alice, created.id, { amount: 400, dueOn: new Date(Date.now() - 3 * DAY), paidAt: null, notes: null });
    await addPayment(a.alice, created.id, { amount: 600, dueOn: new Date(Date.now() + 10 * DAY), paidAt: null, notes: null });

    expect((await overduePayments(a.alice)).map((p) => p.id)).toContain(late.id);
    expect(await overduePaymentCount(a.bob)).toBe(0);
    const before = await overduePaymentCount(a.manager);

    await setPaymentPaid(a.alice, late.id, true);
    const after = await getDeal(a.alice, created.id);
    expect(after?.summary).toMatchObject({ paid: 400, remaining: 600, overdueCount: 0, openInstallments: 1 });
    expect(await overduePaymentCount(a.manager)).toBe(before - 1);

    await expect(setPaymentPaid(a.bob, late.id, false)).rejects.toMatchObject({ code: "notFound" });
    await expect(deletePayment(b.manager, late.id)).rejects.toMatchObject({ code: "notFound" });
  });

  it("stops counting overdue payments once the deal is closed", async () => {
    const created = await createDeal(a.bob, deal({ title: "Closed", totalAmount: 50 }));
    await addPayment(a.bob, created.id, { amount: 50, dueOn: new Date(Date.now() - 5 * DAY), paidAt: null, notes: null });
    expect(await overduePaymentCount(a.bob)).toBe(1);
    await updateDeal(a.bob, created.id, { ...deal(), status: DealStatus.CANCELLED });
    expect(await overduePaymentCount(a.bob)).toBe(0);
  });
});

describe("containers", () => {
  it("numbers containers in order and tracks their status", async () => {
    const created = await createDeal(a.alice, deal({ title: "Shipping" }));
    const first = await addContainer(a.alice, created.id, { status: ContainerStatus.PREPARING_DOCS, reference: null, notes: null });
    const second = await addContainer(a.alice, created.id, { status: ContainerStatus.PREPARING_DOCS, reference: "MSCU1234567", notes: null });
    expect([first.number, second.number]).toEqual([1, 2]);
    await updateContainer(a.alice, first.id, { status: ContainerStatus.SHIPPED, reference: null, notes: "left port" });
    const found = await getDeal(a.alice, created.id);
    expect(found?.containers.map((c) => c.status)).toEqual([ContainerStatus.SHIPPED, ContainerStatus.PREPARING_DOCS]);
    await expect(updateContainer(a.bob, first.id, { status: ContainerStatus.DELIVERED, reference: null, notes: null })).rejects.toMatchObject({ code: "notFound" });
  });
});

describe("deleting deals", () => {
  it("is for managers only and leaves a history record", async () => {
    const created = await createDeal(a.alice, deal({ title: "To delete" }));
    await addPayment(a.alice, created.id, { amount: 10, dueOn: new Date(), paidAt: null, notes: null });
    await expect(deleteDeal(a.alice, created.id)).rejects.toBeInstanceOf(ManagerOnlyError);
    await expect(deleteDeal(b.manager, created.id)).rejects.toMatchObject({ code: "notFound" });
    await deleteDeal(a.manager, created.id);
    expect(await prisma.payment.count({ where: { dealId: created.id } })).toBe(0);
    const audit = await prisma.auditEvent.findFirst({ where: { tenantId: a.tenant.id, action: "DEAL_DELETED" } });
    expect(audit?.details).toMatchObject({ title: "To delete", payments: 1 });
  });
});

describe("deals follow their company", () => {
  it("moves with a merge and goes with a delete", async () => {
    const { mergeCompanies, deleteCompany } = await import("@/server/data/companies");
    const source = await prisma.company.create({ data: { tenantId: a.tenant.id, name: `Src ${run}`, normalizedName: `src ${run}` } });
    const target = await prisma.company.create({ data: { tenantId: a.tenant.id, name: `Dst ${run}`, normalizedName: `dst ${run}` } });
    const moved = await createDeal(a.manager, deal({ companyId: source.id }));
    await addPayment(a.manager, moved.id, { amount: 5, dueOn: new Date(), paidAt: null, notes: null });
    await mergeCompanies(a.manager, source.id, target.id);
    expect((await getDeal(a.manager, moved.id))?.company.id).toBe(target.id);
    await deleteCompany(a.manager, target.id);
    expect(await getDeal(a.manager, moved.id)).toBeNull();
    expect(await prisma.payment.count({ where: { dealId: moved.id } })).toBe(0);
  });
});
