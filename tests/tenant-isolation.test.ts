import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/prisma";
import { GlobalModelAccessError, tenantDb, type TenantDb } from "@/server/tenant-db";

const run = Date.now().toString(36);

let tenantA: { id: string };
let tenantB: { id: string };
let userA: { id: string };
let userB: { id: string };
let dbA: TenantDb;

async function makeTenant(label: string) {
  const tenant = await prisma.tenant.create({ data: { slug: `test-${label}-${run}`, name: `Test ${label}` } });
  const user = await prisma.user.create({
    data: { tenantId: tenant.id, email: `${label}@example.com`, name: `User ${label}`, passwordHash: "x" },
  });
  return { tenant, user };
}

beforeAll(async () => {
  const a = await makeTenant("a");
  const b = await makeTenant("b");
  tenantA = a.tenant;
  tenantB = b.tenant;
  userA = a.user;
  userB = b.user;
  dbA = tenantDb({ tenantId: tenantA.id, userId: userA.id });
});

afterAll(async () => {
  const ids = [tenantA?.id, tenantB?.id].filter(Boolean);
  await prisma.user.deleteMany({ where: { tenantId: { in: ids } } });
  await prisma.tenant.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe("tenant-scoped client", () => {
  it("lists only its own tenant's rows", async () => {
    const users = await dbA.user.findMany({ select: { id: true, tenantId: true } });
    expect(users.map((u) => u.id)).toContain(userA.id);
    expect(users.every((u) => u.tenantId === tenantA.id)).toBe(true);
  });

  it("cannot read another tenant's row by id", async () => {
    expect(await dbA.user.findUnique({ where: { id: userB.id } })).toBeNull();
    expect(await dbA.user.findFirst({ where: { id: userB.id } })).toBeNull();
    expect(await dbA.user.count({ where: { id: userB.id } })).toBe(0);
  });

  it("ignores an explicit tenantId filter pointing at another tenant", async () => {
    const users = await dbA.user.findMany({ where: { tenantId: tenantB.id } });
    expect(users.every((u) => u.tenantId === tenantA.id)).toBe(true);
  });

  it("cannot update or delete another tenant's row", async () => {
    await expect(dbA.user.update({ where: { id: userB.id }, data: { name: "hacked" } })).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
    expect((await dbA.user.updateMany({ where: { id: userB.id }, data: { name: "hacked" } })).count).toBe(0);
    expect((await dbA.user.deleteMany({ where: { id: userB.id } })).count).toBe(0);
    await expect(dbA.user.delete({ where: { id: userB.id } })).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);

    const untouched = await prisma.user.findUniqueOrThrow({ where: { id: userB.id } });
    expect(untouched.name).toBe("User b");
  });

  it("creates rows in its own tenant even when told otherwise", async () => {
    const created = await dbA.user.create({
      data: { tenantId: tenantB.id, email: `planted-${run}@example.com`, name: "Planted", passwordHash: "x" },
    });
    expect(created.tenantId).toBe(tenantA.id);
    expect(created.createdById).toBe(userA.id);
  });

  it("cannot move a row to another tenant", async () => {
    await dbA.user.update({ where: { id: userA.id }, data: { tenantId: tenantB.id } as Prisma.UserUncheckedUpdateInput });
    const after = await prisma.user.findUniqueOrThrow({ where: { id: userA.id } });
    expect(after.tenantId).toBe(tenantA.id);
    expect(after.updatedById).toBe(userA.id);
  });

  it("refuses to touch the global Tenant table", async () => {
    await expect(dbA.tenant.findMany()).rejects.toBeInstanceOf(GlobalModelAccessError);
  });
});
