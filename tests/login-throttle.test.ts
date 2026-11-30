import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/prisma";
import { tenantDb, GlobalModelAccessError } from "@/server/tenant-db";
import {
  clientIp,
  isLoginLocked,
  LOCK_WINDOW_MS,
  MAX_FAILURES_PER_EMAIL,
  MAX_FAILURES_PER_IP,
  recordLoginAttempt,
} from "@/server/login-throttle";

const run = Date.now().toString(36);
const email = (label: string) => `${label}-${run}@example.com`;
const ip = (label: string) => `test-${label}-${run}`;

afterAll(async () => {
  await prisma.loginAttempt.deleteMany({ where: { OR: [{ email: { endsWith: `${run}@example.com` } }, { ip: { endsWith: run } }] } });
  await prisma.$disconnect();
});

async function fail(times: number, who: string, from: string, at = new Date()) {
  for (let i = 0; i < times; i++) await recordLoginAttempt(who, from, false, at);
}

describe("login lockout", () => {
  it("locks an email after too many failures, from any network", async () => {
    await fail(MAX_FAILURES_PER_EMAIL - 1, email("a"), ip("a1"));
    expect(await isLoginLocked(email("a"), ip("a2"))).toBe(false);
    await fail(1, email("a"), ip("a1"));
    expect(await isLoginLocked(email("a"), ip("a2"))).toBe(true);
  });

  it("unlocks after the window passes", async () => {
    const later = new Date(Date.now() + LOCK_WINDOW_MS + 1000);
    expect(await isLoginLocked(email("a"), ip("a2"), later)).toBe(false);
  });

  it("clears earlier failures after a successful sign-in", async () => {
    await fail(MAX_FAILURES_PER_EMAIL - 1, email("b"), ip("b"));
    await recordLoginAttempt(email("b"), ip("b"), true);
    await fail(1, email("b"), ip("b"));
    expect(await isLoginLocked(email("b"), ip("b"))).toBe(false);
  });

  it("locks a network that tries many different emails", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) await recordLoginAttempt(email(`spray${i}`), ip("spray"), false);
    expect(await isLoginLocked(email("fresh"), ip("spray"))).toBe(true);
  });

  it("keeps the attempt log out of reach of tenant code", async () => {
    const db = tenantDb({ tenantId: "any", userId: null });
    await expect(db.loginAttempt.findMany()).rejects.toBeInstanceOf(GlobalModelAccessError);
  });

  it("takes the first forwarded address as the client", () => {
    expect(clientIp("203.0.113.7, 10.0.0.1", null)).toBe("203.0.113.7");
    expect(clientIp(null, "198.51.100.2")).toBe("198.51.100.2");
    expect(clientIp(null, null)).toBe("unknown");
  });
});
