import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { Role } from "@/generated/prisma/enums";
import { prisma } from "./prisma";
import { tenantDb } from "./tenant-db";
import type { Viewer } from "./viewer";

export const SESSION_COOKIE = "session";
const SESSION_DAYS = 7;

type SessionPayload = { userId: string; tenantId: string; version: number };

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function createSession(payload: SessionPayload) {
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(secretKey());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function deleteSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

async function readSessionPayload(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify<SessionPayload>(token, secretKey(), { algorithms: ["HS256"] });
    return { userId: payload.userId, tenantId: payload.tenantId, version: Number(payload.version ?? 0) };
  } catch {
    return null;
  }
}

export const getCurrentUser = cache(async () => {
  const payload = await readSessionPayload();
  if (!payload) return null;

  const db = tenantDb({ tenantId: payload.tenantId, userId: payload.userId });
  const user = await db.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, name: true, email: true, role: true, active: true, tenantId: true, sessionVersion: true },
  });
  if (!user?.active || user.sessionVersion !== payload.version) return null;

  const tenant = await prisma.tenant.findUnique({
    where: { id: user.tenantId },
    select: { id: true, name: true, defaultLocale: true, timeZone: true },
  });
  if (!tenant) return null;

  const viewer: Viewer = { id: user.id, role: user.role, timeZone: tenant.timeZone, db };
  return { ...user, tenant, db, viewer };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireManager(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== Role.MANAGER) redirect("/");
  return user;
}
