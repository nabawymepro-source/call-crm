"use server";

import { z } from "zod";
import { requireUser } from "../session";
import { prisma } from "../prisma";
import { pushConfigured, sendToUser } from "../push";
import { getT, getLocale } from "@/i18n/server";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(500), auth: z.string().min(1).max(500) }),
});

export async function saveSubscription(subscription: unknown) {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) return { ok: false as const };
  const { endpoint, keys } = parsed.data;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: { userId: user.id, tenantId: user.tenantId, p256dh: keys.p256dh, auth: keys.auth, updatedById: user.id },
    create: { endpoint, userId: user.id, tenantId: user.tenantId, p256dh: keys.p256dh, auth: keys.auth, createdById: user.id },
  });
  return { ok: true as const };
}

export async function removeSubscription(endpoint: unknown) {
  const user = await requireUser();
  if (typeof endpoint !== "string") return { ok: false as const };
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  return { ok: true as const };
}

export async function sendTestNotification() {
  const user = await requireUser();
  if (!pushConfigured()) return { ok: false as const, error: "notConfigured" as const };
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const result = await sendToUser(user.id, {
    title: t.appName,
    body: t.reminders.test,
    url: "/follow-ups",
    tag: "test",
    dir: locale === "ar" ? "rtl" : "ltr",
    lang: locale,
  });
  return result.sent > 0 ? { ok: true as const } : { ok: false as const, error: "failed" as const };
}
