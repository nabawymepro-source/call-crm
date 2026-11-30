import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { createCall, deleteCall, updateCall, type CallInput } from "@/server/data/calls";
import { COMPANY_PAGE_SIZE, listCompanies, mergeCompanies } from "@/server/data/companies";
import { sendFollowUpReminders } from "@/server/data/reminders";
import { GET as cronGet } from "@/app/api/cron/follow-up-reminders/route";

const run = Date.now().toString(36);
const tenantIds: string[] = [];
const HOUR = 60 * 60 * 1000;

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `rp-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
  const [manager, alice] = await Promise.all([user(`${label}-manager`, Role.MANAGER), user(`${label}-alice`, Role.STAFF)]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({ id: u.id, role: u.role, timeZone: "Africa/Cairo", db: tenantDb({ tenantId: tenant.id, userId: u.id }) });
  return { tenant, manager: viewer(manager), alice: viewer(alice) };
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

beforeAll(async () => {
  a = await makeTenant("a");
});

afterAll(async () => {
  const where = { tenantId: { in: tenantIds } };
  await prisma.pushSubscription.deleteMany({ where });
  await prisma.auditEvent.deleteMany({ where });
  await prisma.callProduct.deleteMany({ where });
  await prisma.call.deleteMany({ where });
  await prisma.company.deleteMany({ where });
  await prisma.user.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

const lastCalled = async (id: string) => (await prisma.company.findUniqueOrThrow({ where: { id } })).lastCalledAt?.getTime() ?? null;

describe("last call time", () => {
  it("follows new, edited, deleted and merged calls", async () => {
    const early = new Date(Date.now() - 5 * HOUR);
    const late = new Date(Date.now() - HOUR);
    const first = await createCall(a.alice, input({ company: { kind: "new", name: `Track ${run}` }, calledAt: early }));
    expect(await lastCalled(first.companyId)).toBe(early.getTime());

    const second = await createCall(a.alice, input({ company: { kind: "existing", companyId: first.companyId }, calledAt: late }));
    expect(await lastCalled(first.companyId)).toBe(late.getTime());

    await updateCall(a.alice, second.id, input({ company: { kind: "existing", companyId: first.companyId }, calledAt: early }));
    expect(await lastCalled(first.companyId)).toBe(early.getTime());

    await deleteCall(a.manager, second.id);
    await deleteCall(a.manager, first.id);
    expect(await lastCalled(first.companyId)).toBeNull();

    const other = await createCall(a.alice, input({ company: { kind: "new", name: `Other ${run}` }, calledAt: late }));
    await createCall(a.alice, input({ company: { kind: "existing", companyId: first.companyId }, calledAt: early }));
    await mergeCompanies(a.manager, other.companyId, first.companyId);
    expect(await lastCalled(first.companyId)).toBe(late.getTime());
  });
});

describe("paging companies", () => {
  it("splits the manager's list into pages, most recently called first", async () => {
    const extra = COMPANY_PAGE_SIZE + 5;
    await prisma.company.createMany({
      data: Array.from({ length: extra }, (_, i) => ({
        tenantId: a.tenant.id,
        name: `Bulk ${String(i).padStart(3, "0")} ${run}`,
        normalizedName: `bulk ${i} ${run}`,
      })),
    });
    const first = await listCompanies(a.manager, undefined, 1);
    const second = await listCompanies(a.manager, undefined, 2);
    expect(first.companies).toHaveLength(COMPANY_PAGE_SIZE);
    expect(first.total).toBe(second.total);
    expect(first.companies.length + second.companies.length).toBe(first.total);
    expect(first.companies[0].lastCall).not.toBeNull();
    const ids = new Set([...first.companies, ...second.companies].map((c) => c.id));
    expect(ids.size).toBe(first.total);
  });
});

describe("follow-up reminders", () => {
  it("only looks at active people who turned reminders on", async () => {
    await createCall(a.alice, input({ company: { kind: "new", name: `Due ${run}` }, followUpOn: new Date() }));
    await prisma.pushSubscription.create({
      data: { tenantId: a.tenant.id, userId: a.alice.id, endpoint: `https://push.invalid/${run}`, p256dh: "k", auth: "a" },
    });
    const saved = { pub: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY };
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    try {
      const summary = await sendFollowUpReminders();
      expect(summary.users).toBeGreaterThanOrEqual(1);
      expect(summary.notified).toBe(0);
    } finally {
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = saved.pub;
    }
  });

  it("refuses to run the daily job without the secret", async () => {
    const response = await cronGet(new Request("http://localhost/api/cron/follow-up-reminders"));
    expect(response.status).toBe(401);
    const wrong = await cronGet(new Request("http://localhost/api/cron/follow-up-reminders", { headers: { authorization: "Bearer nope" } }));
    expect(wrong.status).toBe(401);
  });
});
