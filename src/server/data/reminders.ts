import { getDictionary, format, isLocale } from "@/i18n/dictionaries";
import { prisma } from "../prisma";
import { tenantDb } from "../tenant-db";
import { sendToUser } from "../push";
import type { Viewer } from "../viewer";
import { dueFollowUpCount } from "./calls";
import { overduePaymentCount } from "./deals";

export type ReminderSummary = { users: number; notified: number; removed: number };

export async function sendFollowUpReminders(now = new Date()): Promise<ReminderSummary> {
  const users = await prisma.user.findMany({
    where: { active: true, pushSubscriptions: { some: {} } },
    select: { id: true, role: true, tenant: { select: { id: true, timeZone: true, defaultLocale: true } } },
  });

  let notified = 0;
  let removed = 0;
  for (const user of users) {
    const viewer: Viewer = {
      id: user.id,
      role: user.role,
      timeZone: user.tenant.timeZone,
      db: tenantDb({ tenantId: user.tenant.id, userId: user.id }),
    };
    const [due, overdue] = await Promise.all([dueFollowUpCount({ ...viewer, role: "STAFF" }, now), overduePaymentCount(viewer, now)]);
    if (due === 0 && overdue === 0) continue;
    const locale = isLocale(user.tenant.defaultLocale) ? user.tenant.defaultLocale : "ar";
    const t = getDictionary(locale).reminders;
    const number = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-GB");
    const common = { dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const), lang: locale };
    const messages = [
      ...(due > 0 ? [{ title: t.title, body: format(t.body, { count: number.format(due) }), url: "/follow-ups", tag: "follow-ups" }] : []),
      ...(overdue > 0
        ? [{ title: t.paymentsTitle, body: format(t.paymentsBody, { count: number.format(overdue) }), url: "/deals", tag: "payments" }]
        : []),
    ];
    let sent = false;
    for (const message of messages) {
      const result = await sendToUser(user.id, { ...message, ...common });
      if (result.sent > 0) sent = true;
      removed += result.removed;
    }
    if (sent) notified++;
  }
  return { users: users.length, notified, removed };
}
