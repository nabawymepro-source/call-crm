import { AuditAction, CallResult } from "@/generated/prisma/enums";
import { recordAudit } from "./audit";
import { normalizeCompanyName } from "@/lib/company-name";
import { dayRangeInZone } from "@/lib/time";
import { phoneDigits } from "@/lib/phone";
import { isManager, visibleCallsWhere, type Viewer } from "../viewer";

export type CompanyInput =
  | { kind: "existing"; companyId: string }
  | { kind: "new"; name: string };

export type ContactInput = {
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  country: string | null;
};

export type CallInput = {
  company: CompanyInput;
  contact: ContactInput;
  calledAt: Date;
  result: CallResult;
  notes: string;
  productIds: string[];
  otherProducts: string | null;
  followUpOn: Date | null;
};

export class AccessDeniedError extends Error {}
export class InvalidReferenceError extends Error {}

const callSelect = {
  id: true,
  calledAt: true,
  result: true,
  notes: true,
  otherProducts: true,
  followUpOn: true,
  followUpDoneAt: true,
  userId: true,
  company: { select: { id: true, name: true, contactPerson: true, phone: true, email: true, country: true } },
  products: { select: { productId: true } },
} as const;

export async function getCallForEdit(viewer: Viewer, callId: string) {
  const call = await viewer.db.call.findFirst({ where: { id: callId, ...visibleCallsWhere(viewer) }, select: callSelect });
  if (!call) return null;
  const { products, ...rest } = call;
  return { ...rest, productIds: products.map((p) => p.productId) };
}

async function validProductIds(viewer: Viewer, productIds: string[]) {
  if (productIds.length === 0) return [];
  const products = await viewer.db.product.findMany({ where: { id: { in: productIds } }, select: { id: true } });
  if (products.length !== new Set(productIds).size) throw new InvalidReferenceError("Unknown product");
  return products.map((p) => p.id);
}

function cleanContact(contact: ContactInput) {
  return Object.fromEntries(Object.entries(contact).filter(([, value]) => value !== null)) as Partial<ContactInput>;
}

async function resolveCompanyId(viewer: Viewer, company: CompanyInput, contact: ContactInput) {
  if (company.kind === "existing") {
    const found = await viewer.db.company.findUnique({ where: { id: company.companyId }, select: { id: true } });
    if (!found) throw new InvalidReferenceError("Unknown company");
    const updates = { ...cleanContact(contact), ...(contact.phone ? { phoneDigits: phoneDigits(contact.phone) } : {}) };
    if (Object.keys(updates).length > 0) {
      await viewer.db.company.update({ where: { id: found.id }, data: updates });
    }
    return found.id;
  }

  const created = await viewer.db.company.create({
    data: {
      name: company.name.trim(),
      normalizedName: normalizeCompanyName(company.name),
      ...contact,
      phoneDigits: phoneDigits(contact.phone),
    } as never,
    select: { id: true },
  });
  return created.id;
}

export async function refreshLastCalled(viewer: Viewer, companyIds: string[]) {
  for (const companyId of new Set(companyIds)) {
    const latest = await viewer.db.call.aggregate({ where: { companyId }, _max: { calledAt: true } });
    await viewer.db.company.updateMany({ where: { id: companyId }, data: { lastCalledAt: latest._max.calledAt } });
  }
}

export async function createCall(viewer: Viewer, input: CallInput) {
  const productIds = await validProductIds(viewer, input.productIds);
  const companyId = await resolveCompanyId(viewer, input.company, input.contact);

  const call = await viewer.db.call.create({
    data: {
      companyId,
      userId: viewer.id,
      calledAt: input.calledAt,
      result: input.result,
      notes: input.notes,
      otherProducts: input.otherProducts,
      followUpOn: input.followUpOn,
    } as never,
    select: { id: true, companyId: true },
  });

  if (productIds.length > 0) {
    await viewer.db.callProduct.createMany({
      data: productIds.map((productId) => ({ callId: call.id, productId })) as never,
    });
  }
  await refreshLastCalled(viewer, [call.companyId]);
  return call;
}

export async function updateCall(viewer: Viewer, callId: string, input: CallInput) {
  const existing = await viewer.db.call.findFirst({
    where: { id: callId, ...visibleCallsWhere(viewer) },
    select: { id: true, followUpOn: true, companyId: true },
  });
  if (!existing) throw new AccessDeniedError("Call not found");

  const productIds = await validProductIds(viewer, input.productIds);
  const companyId = await resolveCompanyId(viewer, input.company, input.contact);
  const followUpChanged = existing.followUpOn?.getTime() !== input.followUpOn?.getTime();

  await viewer.db.call.update({
    where: { id: callId },
    data: {
      companyId,
      calledAt: input.calledAt,
      result: input.result,
      notes: input.notes,
      otherProducts: input.otherProducts,
      followUpOn: input.followUpOn,
      editedAt: new Date(),
      editedById: viewer.id,
      ...(followUpChanged ? { followUpDoneAt: null } : {}),
    },
  });

  await viewer.db.callProduct.deleteMany({ where: { callId, productId: { notIn: productIds } } });
  const kept = await viewer.db.callProduct.findMany({ where: { callId }, select: { productId: true } });
  const keptIds = new Set(kept.map((k) => k.productId));
  const toAdd = productIds.filter((id) => !keptIds.has(id));
  if (toAdd.length > 0) {
    await viewer.db.callProduct.createMany({ data: toAdd.map((productId) => ({ callId, productId })) as never });
  }
  await refreshLastCalled(viewer, [existing.companyId, companyId]);
  return { id: callId, companyId };
}

export async function deleteCall(viewer: Viewer, callId: string) {
  if (!isManager(viewer)) throw new AccessDeniedError("Only managers can delete calls");
  const call = await viewer.db.call.findFirst({
    where: { id: callId },
    select: {
      id: true,
      companyId: true,
      calledAt: true,
      result: true,
      notes: true,
      company: { select: { name: true } },
      user: { select: { name: true } },
    },
  });
  if (!call) throw new AccessDeniedError("Call not found");
  await viewer.db.callProduct.deleteMany({ where: { callId } });
  await viewer.db.call.delete({ where: { id: callId } });
  await recordAudit(viewer, AuditAction.CALL_DELETED, call.company.name, {
    calledAt: call.calledAt.toISOString(),
    result: call.result,
    caller: call.user.name,
    notes: call.notes.slice(0, 500),
  });
  await refreshLastCalled(viewer, [call.companyId]);
  return { id: call.id, companyId: call.companyId };
}

export async function setFollowUpDone(viewer: Viewer, callId: string, done: boolean) {
  const result = await viewer.db.call.updateMany({
    where: { id: callId, ...visibleCallsWhere(viewer) },
    data: { followUpDoneAt: done ? new Date() : null },
  });
  if (result.count === 0) throw new AccessDeniedError("Call not found");
}

export async function listFollowUps(viewer: Viewer, now = new Date()) {
  const { start: todayStart, end: todayEnd } = dayRangeInZone(now, viewer.timeZone);
  const calls = await viewer.db.call.findMany({
    where: { ...visibleCallsWhere(viewer), followUpOn: { not: null }, followUpDoneAt: null },
    orderBy: { followUpOn: "asc" },
    select: {
      id: true,
      followUpOn: true,
      result: true,
      notes: true,
      company: { select: { id: true, name: true, phone: true } },
      ...(isManager(viewer) ? { user: { select: { name: true } } } : {}),
    },
    take: 300,
  });

  const withCaller = calls.map((call) => ({
    ...call,
    followUpOn: call.followUpOn!,
    callerName: "user" in call ? (call.user as { name: string }).name : null,
  }));

  return {
    overdue: withCaller.filter((c) => c.followUpOn < todayStart),
    today: withCaller.filter((c) => c.followUpOn >= todayStart && c.followUpOn < todayEnd),
    upcoming: withCaller.filter((c) => c.followUpOn >= todayEnd),
  };
}

export async function myDay(viewer: Viewer, now = new Date()) {
  const { start, end } = dayRangeInZone(now, viewer.timeZone);
  const mine = { userId: viewer.id, calledAt: { gte: start, lt: end } };

  const [calls, followUpsDue] = await Promise.all([
    viewer.db.call.findMany({
      where: mine,
      orderBy: { calledAt: "desc" },
      select: { id: true, calledAt: true, result: true, notes: true, company: { select: { id: true, name: true } } },
    }),
    viewer.db.call.count({
      where: { userId: viewer.id, followUpDoneAt: null, followUpOn: { lt: end } },
    }),
  ]);

  return {
    calls,
    stats: {
      calls: calls.length,
      companies: new Set(calls.map((c) => c.company.id)).size,
      interested: calls.filter((c) => c.result === CallResult.INTERESTED).length,
      followUpsDue,
    },
  };
}

export async function dueFollowUpCount(viewer: Viewer, now = new Date()) {
  const { end } = dayRangeInZone(now, viewer.timeZone);
  return viewer.db.call.count({
    where: { ...visibleCallsWhere(viewer), followUpDoneAt: null, followUpOn: { lt: end } },
  });
}
