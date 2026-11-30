import "dotenv/config";
import bcrypt from "bcryptjs";
import { Role } from "../src/generated/prisma/enums";
import { prisma } from "../src/server/prisma";

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required to seed the first manager`);
  return value;
}

async function main() {
  const slug = process.env.DEFAULT_TENANT_SLUG ?? "default";
  const tenantName = process.env.SEED_TENANT_NAME ?? "My Company";
  const email = requiredEnv("SEED_MANAGER_EMAIL").trim().toLowerCase();
  const password = requiredEnv("SEED_MANAGER_PASSWORD");

  const tenant = await prisma.tenant.upsert({
    where: { slug },
    update: {},
    create: { slug, name: tenantName },
  });

  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email } },
    update: {},
    create: {
      tenantId: tenant.id,
      email,
      name: process.env.SEED_MANAGER_NAME ?? "Manager",
      role: Role.MANAGER,
      passwordHash: await bcrypt.hash(password, 10),
    },
  });

  console.log(`Seeded tenant "${tenant.slug}" with manager ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
