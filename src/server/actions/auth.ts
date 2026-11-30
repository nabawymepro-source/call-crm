"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE, THEME_COOKIE } from "@/i18n/server";
import { isLocale } from "@/i18n/dictionaries";
import { prisma } from "../prisma";
import { createSession, deleteSession } from "../session";

const TIMING_SAFE_DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export type LoginState = { error?: "invalid" } | undefined;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

async function currentTenantId() {
  const slug = process.env.DEFAULT_TENANT_SLUG ?? "default";
  const tenant = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
  return tenant?.id ?? null;
}

export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };

  const tenantId = await currentTenantId();
  if (!tenantId) return { error: "invalid" };

  const user = await prisma.user.findUnique({
    where: { tenantId_email: { tenantId, email: parsed.data.email } },
    select: { id: true, tenantId: true, passwordHash: true, active: true },
  });
  const passwordMatches = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? TIMING_SAFE_DUMMY_HASH);
  if (!user || !user.active || !passwordMatches) return { error: "invalid" };

  await createSession({ userId: user.id, tenantId: user.tenantId });
  redirect("/");
}

export async function logout() {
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
