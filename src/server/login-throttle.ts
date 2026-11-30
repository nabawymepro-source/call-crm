import { prisma } from "./prisma";

export const LOCK_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 20;
const KEEP_HISTORY_MS = 30 * 24 * 60 * 60 * 1000;

export async function isLoginLocked(email: string, ip: string, now = new Date()) {
  const since = new Date(now.getTime() - LOCK_WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    prisma.loginAttempt.count({ where: { email, success: false, createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }),
  ]);
  return byEmail >= MAX_FAILURES_PER_EMAIL || byIp >= MAX_FAILURES_PER_IP;
}

export async function recordLoginAttempt(email: string, ip: string, success: boolean, now = new Date()) {
  await prisma.loginAttempt.create({ data: { email, ip, success, createdAt: now } });
  if (success) {
    await prisma.loginAttempt.deleteMany({ where: { email, success: false } });
  }
  await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_HISTORY_MS) } } });
}

export function clientIp(forwardedFor: string | null, realIp: string | null) {
  return (forwardedFor?.split(",")[0] ?? realIp ?? "unknown").trim().slice(0, 64) || "unknown";
}
