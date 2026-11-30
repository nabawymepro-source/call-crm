import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

const TIMING_SAFE_DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);
const MAX_ACCOUNTS_PER_EMAIL = 5;

export async function findLoginUser(email: string, password: string) {
  const candidates = await prisma.user.findMany({
    where: { email: email.trim().toLowerCase(), active: true },
    select: { id: true, tenantId: true, passwordHash: true, role: true, sessionVersion: true, tenant: { select: { timeZone: true } } },
    orderBy: { createdAt: "asc" },
    take: MAX_ACCOUNTS_PER_EMAIL,
  });
  if (candidates.length === 0) {
    await bcrypt.compare(password, TIMING_SAFE_DUMMY_HASH);
    return null;
  }
  for (const candidate of candidates) {
    if (await bcrypt.compare(password, candidate.passwordHash)) {
      const { passwordHash: _hash, ...user } = candidate;
      return user;
    }
  }
  return null;
}
