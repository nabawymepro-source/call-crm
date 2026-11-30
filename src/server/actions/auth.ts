"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE, THEME_COOKIE } from "@/i18n/server";
import { isLocale } from "@/i18n/dictionaries";
import { WorkEndReason } from "@/generated/prisma/enums";
import { prisma } from "../prisma";
import { createSession, deleteSession, getCurrentUser } from "../session";
import { tenantDb } from "../tenant-db";
import { checkIn, checkOut } from "../data/attendance";
import { clientIp, isLoginLocked, recordLoginAttempt } from "../login-throttle";

const TIMING_SAFE_DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export type LoginState = { error?: "invalid" | "locked" } | undefined;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

async function currentTenant() {
  const slug = process.env.DEFAULT_TENANT_SLUG ?? "default";
  return prisma.tenant.findUnique({ where: { slug }, select: { id: true, timeZone: true } });
}

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };

  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders.get("x-forwarded-for"), requestHeaders.get("x-real-ip"));
  const { email } = parsed.data;
  if (await isLoginLocked(email, ip)) return { error: "locked" };

  const tenant = await currentTenant();
  if (!tenant) return { error: "invalid" };
  const tenantId = tenant.id;

  const user = await prisma.user.findUnique({
    where: { tenantId_email: { tenantId, email: parsed.data.email } },
    select: { id: true, tenantId: true, passwordHash: true, active: true, role: true, sessionVersion: true },
  });
  const passwordMatches = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? TIMING_SAFE_DUMMY_HASH);
  const success = Boolean(user?.active && passwordMatches);
  await recordLoginAttempt(email, ip, success);
  if (!user || !success) return { error: "invalid" };

  await createSession({ userId: user.id, tenantId: user.tenantId, version: user.sessionVersion });
  await checkIn({
    id: user.id,
    role: user.role,
    timeZone: tenant.timeZone,
    db: tenantDb({ tenantId: user.tenantId, userId: user.id }),
  });
  redirect("/");
}

export async function logout() {
  const user = await getCurrentUser();
  if (user) await checkOut(user.viewer, WorkEndReason.SIGN_OUT);
  await deleteSession();
  redirect("/login");
}

export async function setTheme(theme: string) {
  if (theme !== "light" && theme !== "dark") return;
  (await cookies()).set(THEME_COOKIE, theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function setLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
