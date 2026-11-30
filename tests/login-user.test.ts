import bcrypt from "bcryptjs";
import { afterAll, describe, expect, it } from "vitest";
import { Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { findLoginUser } from "@/server/login-user";

const run = Date.now().toString(36);
const tenantIds: string[] = [];
const email = `shared-${run}@example.com`;

async function workspace(label: string, password: string, active = true) {
  const tenant = await prisma.tenant.create({ data: { slug: `lu-${label}-${run}`, name: label, timeZone: label === "a" ? "Africa/Cairo" : "Asia/Dubai" } });
  tenantIds.push(tenant.id);
  const user = await prisma.user.create({
    data: { tenantId: tenant.id, email, name: label, role: Role.MANAGER, active, passwordHash: await bcrypt.hash(password, 4) },
  });
  return { tenant, user };
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { tenantId: { in: tenantIds } } });
  await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
  await prisma.$disconnect();
});

describe("signing in to the right workspace", () => {
  it("finds the account whose password matches, in any workspace", async () => {
    const a = await workspace("a", "password-a");
    const b = await workspace("b", "password-b");
    await workspace("c", "password-c", false);

    expect((await findLoginUser(email, "password-a"))?.tenantId).toBe(a.tenant.id);
    const inB = await findLoginUser(` ${email.toUpperCase()} `, "password-b");
    expect(inB?.tenantId).toBe(b.tenant.id);
    expect(inB?.tenant.timeZone).toBe("Asia/Dubai");
    expect(inB).not.toHaveProperty("passwordHash");
    expect(await findLoginUser(email, "password-c")).toBeNull();
    expect(await findLoginUser(email, "wrong")).toBeNull();
    expect(await findLoginUser(`nobody-${run}@example.com`, "password-a")).toBeNull();
  });
});
