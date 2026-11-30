import type { AuditAction } from "@/generated/prisma/enums";
import { isManager, type Viewer } from "../viewer";
import { ManagerOnlyError } from "./attendance";

const LIST_LIMIT = 200;

export type AuditDetails = Record<string, string | number | null>;

export async function recordAudit(viewer: Viewer, action: AuditAction, subject: string, details: AuditDetails) {
  await viewer.db.auditEvent.create({ data: { action, subject, details } as never });
}

export async function listAudit(viewer: Viewer) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can see the history");
  const events = await viewer.db.auditEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: LIST_LIMIT,
    select: { id: true, action: true, subject: true, details: true, createdAt: true, createdById: true },
  });
  const ids = [...new Set(events.map((e) => e.createdById).filter((id): id is string => Boolean(id)))];
  const people = await viewer.db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  const names = new Map(people.map((p) => [p.id, p.name]));
  return events.map(({ createdById, details, ...event }) => ({
    ...event,
    details: details as AuditDetails,
    by: createdById ? (names.get(createdById) ?? null) : null,
  }));
}
