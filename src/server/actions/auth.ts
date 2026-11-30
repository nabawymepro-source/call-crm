"use server";

import { z } from "zod";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE, THEME_COOKIE } from "@/i18n/server";
import { isLocale } from "@/i18n/dictionaries";
import { WorkEndReason } from "@/generated/prisma/enums";
import { findLoginUser } from "../login-user";
import { createSession, deleteSession, getCurrentUser } from "../session";
import { tenantDb } from "../tenant-db";
import { checkIn, checkOut } from "../data/attendance";
import { clientIp, isLoginLocked, recordLoginAttempt } from "../login-throttle";

export type LoginState = { error?: "invalid" | "locked" } | undefined;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };

  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders.get("x-forwarded-for"), requestHeaders.get("x-real-ip"));
  const { email } = parsed.data;
  if (await isLoginLocked(email, ip)) return { error: "locked" };

  const user = await findLoginUser(email, parsed.data.password);
  await recordLoginAttempt(email, ip, Boolean(user));
  if (!user) return { error: "invalid" };

  await createSession({ userId: user.id, tenantId: user.tenantId, version: user.sessionVersion });
  await checkIn({
    id: user.id,
    role: user.role,
    timeZone: user.tenant.timeZone,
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
