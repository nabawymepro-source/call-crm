import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallResult, Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { ManagerOnlyError } from "@/server/data/attendance";
import { AccountError, changeOwnPassword, resetPassword, updateStaffMember } from "@/server/data/accounts";
import { createCall, setFollowUpDone, updateCall, type CallInput } from "@/server/data/calls";
import { CompanyActionError, deleteCompany, getCompanyWithHistory, mergeCompanies, updateCompany } from "@/server/data/companies";

const run = Date.now().toString(36);
const tenantIds: string[] = [];
const PASSWORD = "original-pass";

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `mgmt-${label}-${run}`, name: label } });
  tenantIds.push(tenant.id);
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const user = (name: string, role: Role) =>
    prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash } });
  const [manager, manager2, alice, bob] = await Promise.all([
    user(`${label}-manager`, Role.MANAGER),
    user(`${label}-manager2`, Role.MANAGER),
    user(`${label}-alice`, Role.STAFF),
    user(`${label}-bob`, Role.STAFF),
  ]);
  const viewer = (u: { id: string; role: Role }): Viewer => ({
    id: u.id,
    role: u.role,
    timeZone: "Africa/Cairo",
    db: tenantDb({ tenantId: tenant.id, userId: u.id }),
  });
  return { tenant, manager: viewer(manager), manager2: viewer(manager2), alice: viewer(alice), bob: viewer(bob) };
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

const version = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).sessionVersion;

describe("passwords", () => {
  it("changes your own password only with the right current one, and signs out other devices", async () => {
    await expect(changeOwnPassword(a.alice, "wrong", "new-password-1")).rejects.toMatchObject({ code: "wrongPassword" });
    await expect(changeOwnPassword(a.alice, PASSWORD, "short")).rejects.toMatchObject({ code: "weakPassword" });
    const before = await version(a.alice.id);
    await changeOwnPassword(a.alice, PASSWORD, "new-password-1");
    const user = await prisma.user.findUniqueOrThrow({ where: { id: a.alice.id } });
    expect(user.sessionVersion).toBe(before + 1);
    expect(await bcrypt.compare("new-password-1", user.passwordHash)).toBe(true);
  });

  it("lets only managers reset someone's password, which signs them out", async () => {
    await expect(resetPassword(a.alice, a.bob.id, "another-pass")).rejects.toBeInstanceOf(ManagerOnlyError);
    const before = await version(a.bob.id);
    await resetPassword(a.manager, a.bob.id, "reset-pass-1");
    expect(await version(a.bob.id)).toBe(before + 1);
  });

  it("can't reset a password in another company account", async () => {
    await expect(resetPassword(a.manager, b.alice.id, "reset-pass-1")).rejects.toMatchObject({ code: "notFound" });
  });
});

describe("editing staff", () => {
  it("updates name, email and role, signing out on role change", async () => {
    const before = await version(a.bob.id);
    await updateStaffMember(a.manager, a.bob.id, { name: "Bob Renamed", email: `bob-new-${run}@example.com`, role: Role.MANAGER });
    const bob = await prisma.user.findUniqueOrThrow({ where: { id: a.bob.id } });
    expect([bob.name, bob.email, bob.role]).toEqual(["Bob Renamed", `bob-new-${run}@example.com`, Role.MANAGER]);
    expect(bob.sessionVersion).toBe(before + 1);
    await updateStaffMember(a.manager, a.bob.id, { name: "Bob", email: bob.email, role: Role.STAFF });
  });

  it("refuses a duplicate email, self-demotion and staff editors", async () => {
    await expect(
      updateStaffMember(a.manager, a.bob.id, { name: "Bob", email: `a-alice-${run}@example.com`, role: Role.STAFF }),
    ).rejects.toMatchObject({ code: "emailTaken" });
    await expect(
      updateStaffMember(a.manager, a.manager.id, { name: "M", email: `a-manager-${run}@example.com`, role: Role.STAFF }),
    ).rejects.toBeInstanceOf(AccountError);
    await expect(
      updateStaffMember(a.alice, a.bob.id, { name: "x", email: `x-${run}@example.com`, role: Role.MANAGER }),
    ).rejects.toBeInstanceOf(ManagerOnlyError);
  });
});

describe("companies", () => {
  it("lets staff edit companies they called, but not others", async () => {
    const mine = await createCall(a.alice, input({ company: { kind: "new", name: `Mine ${run}` } }));
    const theirs = await createCall(a.bob, input({ company: { kind: "new", name: `Theirs ${run}` } }));
    await updateCompany(a.alice, mine.companyId, { name: `Mine Renamed ${run}`, contactPerson: "Omar", phone: "010 1234 5678", email: null, country: null });
    const updated = await prisma.company.findUniqueOrThrow({ where: { id: mine.companyId } });
    expect(updated.normalizedName).toBe(`mine renamed ${run}`);
    expect(updated.phoneDigits).toBe("01012345678");
    await expect(
      updateCompany(a.alice, theirs.companyId, { name: "x", contactPerson: null, phone: null, email: null, country: null }),
    ).rejects.toMatchObject({ code: "notFound" });
  });

  it("merges a duplicate: moves calls, fills blanks, removes the duplicate", async () => {
    const keep = await createCall(a.alice, input({ company: { kind: "new", name: `Keep ${run}` } }));
    const dup = await createCall(a.bob, input({ company: { kind: "new", name: `Keep Dup ${run}` }, contact: { contactPerson: null, phone: "+20 111", email: "dup@example.com", country: null } }));
    await expect(mergeCompanies(a.alice, dup.companyId, keep.companyId)).rejects.toMatchObject({ code: "managerOnly" });
    await expect(mergeCompanies(a.manager, keep.companyId, keep.companyId)).rejects.toMatchObject({ code: "sameCompany" });
    await mergeCompanies(a.manager, dup.companyId, keep.companyId);
    expect(await prisma.company.findUnique({ where: { id: dup.companyId } })).toBeNull();
    expect(await prisma.call.count({ where: { companyId: keep.companyId } })).toBe(2);
    const kept = await prisma.company.findUniqueOrThrow({ where: { id: keep.companyId } });
    expect([kept.phone, kept.phoneDigits, kept.email]).toEqual(["+20 111", "20111", "dup@example.com"]);
  });

  it("never merges across company accounts", async () => {
    const ours = await createCall(a.alice, input({ company: { kind: "new", name: `Ours ${run}` } }));
    const other = await createCall(b.alice, input({ company: { kind: "new", name: `Other ${run}` } }));
    await expect(mergeCompanies(a.manager, ours.companyId, other.companyId)).rejects.toBeInstanceOf(CompanyActionError);
    await expect(deleteCompany(a.manager, other.companyId)).rejects.toMatchObject({ code: "notFound" });
  });

  it("deletes a company with all its calls, managers only", async () => {
    const gone = await createCall(a.alice, input({ company: { kind: "new", name: `Gone ${run}` } }));
    await expect(deleteCompany(a.alice, gone.companyId)).rejects.toMatchObject({ code: "managerOnly" });
    await deleteCompany(a.manager, gone.companyId);
    expect(await prisma.company.findUnique({ where: { id: gone.companyId } })).toBeNull();
    expect(await prisma.call.count({ where: { companyId: gone.companyId } })).toBe(0);
  });
});

describe("edit history", () => {
  it("records who edited a call, but not when a follow-up is ticked off", async () => {
    const call = await createCall(a.alice, input({ company: { kind: "new", name: `Hist ${run}` }, followUpOn: new Date() }));
    await setFollowUpDone(a.alice, call.id, true);
    expect((await prisma.call.findUniqueOrThrow({ where: { id: call.id } })).editedAt).toBeNull();

    await updateCall(a.manager, call.id, input({ company: { kind: "existing", companyId: call.companyId }, notes: "fixed" }));
    const history = await getCompanyWithHistory(a.manager, call.companyId);
    expect(history?.calls[0].editedByName).toBe("a-manager");
    expect(history?.company.addedBy).toBe("a-alice");

    const staffView = await getCompanyWithHistory(a.alice, call.companyId);
    expect(staffView?.calls[0].editedAt).toBeInstanceOf(Date);
    expect(staffView?.calls[0].editedByName).toBeNull();
    expect(staffView?.company.addedBy).toBeNull();
  });
});
