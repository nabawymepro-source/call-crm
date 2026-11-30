import { AuditAction, ContainerStatus, DealStatus } from "@/generated/prisma/enums";
import { startOfDayInZone } from "@/lib/time";
import { fromCents, toCents } from "@/lib/money";
import { isManager, visibleCallsWhere, type Viewer } from "../viewer";
import { recordAudit } from "./audit";
import { ManagerOnlyError } from "./attendance";

export class DealError extends Error {
  constructor(readonly code: "notFound" | "unknownCompany" | "unknownCall" | "unknownOwner") {
    super(code);
  }
}

export type DealInput = {
  companyId: string;
  callId: string | null;
  ownerId: string | null;
  title: string;
  totalAmount: number;
  currency: string;
  status: DealStatus;
  notes: string | null;
};

export type PaymentInput = { amount: number; dueOn: Date; paidAt: Date | null; notes: string | null };
export type ContainerInput = { status: ContainerStatus; reference: string | null; notes: string | null };

export type DealStatusFilter = DealStatus | "ALL";

export function visibleDealsWhere(viewer: Viewer) {
  return isManager(viewer) ? {} : { ownerId: viewer.id };
}

type MoneyLike = { toString(): string };
type PaymentRow = { id: string; amount: MoneyLike; dueOn: Date; paidAt: Date | null };

export type DealSummary = {
  total: number;
  paid: number;
  remaining: number;
  unscheduled: number;
  openInstallments: number;
  overdueCount: number;
  overdueAmount: number;
  nextDue: { dueOn: Date; amount: number } | null;
};

export function summarizeDeal(totalAmount: MoneyLike, payments: PaymentRow[], todayStart: Date): DealSummary {
  const total = toCents(totalAmount);
  let paid = 0;
  let scheduled = 0;
  let overdueCount = 0;
  let overdue = 0;
  let nextDue: { dueOn: Date; amount: number } | null = null;
  for (const payment of payments) {
    const amount = toCents(payment.amount);
    scheduled += amount;
    if (payment.paidAt) {
      paid += amount;
      continue;
    }
    if (payment.dueOn < todayStart) {
      overdueCount++;
      overdue += amount;
    }
    if (!nextDue || payment.dueOn < nextDue.dueOn) nextDue = { dueOn: payment.dueOn, amount: fromCents(amount) };
  }
  return {
    total: fromCents(total),
    paid: fromCents(paid),
    remaining: fromCents(Math.max(total - paid, 0)),
    unscheduled: fromCents(Math.max(total - scheduled, 0)),
    openInstallments: payments.filter((p) => !p.paidAt).length,
    overdueCount,
    overdueAmount: fromCents(overdue),
    nextDue,
  };
}

const paymentSelect = { id: true, amount: true, dueOn: true, paidAt: true, notes: true } as const;

async function checkCompany(viewer: Viewer, companyId: string) {
  const company = await viewer.db.company.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) throw new DealError("unknownCompany");
}

async function checkCall(viewer: Viewer, callId: string | null, companyId: string) {
  if (!callId) return;
  const call = await viewer.db.call.findFirst({ where: { id: callId, companyId, ...visibleCallsWhere(viewer) }, select: { id: true } });
  if (!call) throw new DealError("unknownCall");
}

async function resolveOwner(viewer: Viewer, ownerId: string | null, fallback: string) {
  if (!isManager(viewer) || !ownerId || ownerId === fallback) return fallback;
  const owner = await viewer.db.user.findFirst({ where: { id: ownerId, active: true }, select: { id: true } });
  if (!owner) throw new DealError("unknownOwner");
  return owner.id;
}

async function findVisibleDeal(viewer: Viewer, dealId: string) {
  const deal = await viewer.db.deal.findFirst({
    where: { id: dealId, ...visibleDealsWhere(viewer) },
    select: { id: true, ownerId: true, companyId: true, title: true },
  });
  if (!deal) throw new DealError("notFound");
  return deal;
}

export async function createDeal(viewer: Viewer, input: DealInput) {
  await checkCompany(viewer, input.companyId);
  await checkCall(viewer, input.callId, input.companyId);
  const ownerId = await resolveOwner(viewer, input.ownerId, viewer.id);
  return viewer.db.deal.create({
    data: {
      companyId: input.companyId,
      callId: input.callId,
      ownerId,
      title: input.title,
      totalAmount: input.totalAmount,
      currency: input.currency,
      status: input.status,
      notes: input.notes,
    } as never,
    select: { id: true, companyId: true },
  });
}

export async function updateDeal(viewer: Viewer, dealId: string, input: Omit<DealInput, "companyId" | "callId">) {
  const deal = await findVisibleDeal(viewer, dealId);
  const ownerId = await resolveOwner(viewer, input.ownerId, deal.ownerId);
  await viewer.db.deal.update({
    where: { id: deal.id },
    data: {
      ownerId,
      title: input.title,
      totalAmount: input.totalAmount,
      currency: input.currency,
      status: input.status,
      notes: input.notes,
    },
  });
  return deal;
}

export async function deleteDeal(viewer: Viewer, dealId: string) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can delete deals");
  const deal = await viewer.db.deal.findUnique({
    where: { id: dealId },
    select: {
      id: true,
      companyId: true,
      title: true,
      totalAmount: true,
      currency: true,
      company: { select: { name: true } },
      _count: { select: { payments: true, containers: true } },
    },
  });
  if (!deal) throw new DealError("notFound");
  await viewer.db.deal.delete({ where: { id: deal.id } });
  await recordAudit(viewer, AuditAction.DEAL_DELETED, deal.company.name, {
    title: deal.title,
    total: `${deal.totalAmount.toString()} ${deal.currency}`,
    payments: deal._count.payments,
    containers: deal._count.containers,
  });
  return deal;
}

export async function getDeal(viewer: Viewer, dealId: string, now = new Date()) {
  const deal = await viewer.db.deal.findFirst({
    where: { id: dealId, ...visibleDealsWhere(viewer) },
    select: {
      id: true,
      title: true,
      totalAmount: true,
      currency: true,
      status: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      ownerId: true,
      callId: true,
      company: { select: { id: true, name: true, phone: true, contactPerson: true } },
      owner: { select: { id: true, name: true } },
      payments: { select: paymentSelect, orderBy: [{ dueOn: "asc" }, { createdAt: "asc" }] },
      containers: {
        select: { id: true, number: true, status: true, reference: true, notes: true, updatedAt: true },
        orderBy: { number: "asc" },
      },
    },
  });
  if (!deal) return null;
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  return {
    ...deal,
    totalAmount: Number(deal.totalAmount),
    payments: deal.payments.map((p) => ({ ...p, amount: Number(p.amount), overdue: !p.paidAt && p.dueOn < todayStart })),
    summary: summarizeDeal(deal.totalAmount, deal.payments, todayStart),
  };
}

export async function listDeals(viewer: Viewer, status: DealStatusFilter = DealStatus.ACTIVE, now = new Date()) {
  const deals = await viewer.db.deal.findMany({
    where: { ...visibleDealsWhere(viewer), ...(status === "ALL" ? {} : { status }) },
    select: {
      id: true,
      title: true,
      totalAmount: true,
      currency: true,
      status: true,
      createdAt: true,
      company: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true } },
      payments: { select: { id: true, amount: true, dueOn: true, paidAt: true } },
      containers: { select: { status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  return deals.map(({ payments, containers, totalAmount, ...deal }) => ({
    ...deal,
    summary: summarizeDeal(totalAmount, payments, todayStart),
    containers: {
      total: containers.length,
      delivered: containers.filter((c) => c.status === ContainerStatus.DELIVERED).length,
    },
  }));
}

export async function overduePayments(viewer: Viewer, now = new Date()) {
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  const payments = await viewer.db.payment.findMany({
    where: {
      paidAt: null,
      dueOn: { lt: todayStart },
      deal: { status: DealStatus.ACTIVE, ...visibleDealsWhere(viewer) },
    },
    select: {
      ...paymentSelect,
      deal: { select: { id: true, title: true, currency: true, company: { select: { id: true, name: true, phone: true } }, owner: { select: { name: true } } } },
    },
    orderBy: { dueOn: "asc" },
    take: 200,
  });
  return payments.map((p) => ({ ...p, amount: Number(p.amount) }));
}

export async function overduePaymentCount(viewer: Viewer, now = new Date()) {
  const todayStart = startOfDayInZone(now, viewer.timeZone);
  return viewer.db.payment.count({
    where: { paidAt: null, dueOn: { lt: todayStart }, deal: { status: DealStatus.ACTIVE, ...visibleDealsWhere(viewer) } },
  });
}

export async function companyDeals(viewer: Viewer, companyId: string) {
  const deals = await viewer.db.deal.findMany({
    where: { companyId, ...visibleDealsWhere(viewer) },
    select: { id: true, title: true, status: true, totalAmount: true, currency: true },
    orderBy: { createdAt: "desc" },
  });
  return deals.map((d) => ({ ...d, totalAmount: Number(d.totalAmount) }));
}

export async function companiesWithDeals(viewer: Viewer, companyIds: string[]) {
  if (companyIds.length === 0) return new Set<string>();
  const rows = await viewer.db.deal.findMany({
    where: { companyId: { in: companyIds }, status: { not: DealStatus.CANCELLED } },
    select: { companyId: true },
    distinct: ["companyId"],
  });
  return new Set(rows.map((r) => r.companyId));
}

async function findVisiblePayment(viewer: Viewer, paymentId: string) {
  const payment = await viewer.db.payment.findFirst({
    where: { id: paymentId, deal: visibleDealsWhere(viewer) },
    select: { id: true, dealId: true },
  });
  if (!payment) throw new DealError("notFound");
  return payment;
}

export async function addPayment(viewer: Viewer, dealId: string, input: PaymentInput) {
  const deal = await findVisibleDeal(viewer, dealId);
  return viewer.db.payment.create({
    data: { dealId: deal.id, amount: input.amount, dueOn: input.dueOn, paidAt: input.paidAt, notes: input.notes } as never,
    select: { id: true, dealId: true },
  });
}

export async function updatePayment(viewer: Viewer, paymentId: string, input: PaymentInput) {
  const payment = await findVisiblePayment(viewer, paymentId);
  await viewer.db.payment.update({
    where: { id: payment.id },
    data: { amount: input.amount, dueOn: input.dueOn, paidAt: input.paidAt, notes: input.notes },
  });
  return payment;
}

export async function setPaymentPaid(viewer: Viewer, paymentId: string, paid: boolean, now = new Date()) {
  const payment = await findVisiblePayment(viewer, paymentId);
  await viewer.db.payment.update({ where: { id: payment.id }, data: { paidAt: paid ? now : null } });
  return payment;
}

export async function deletePayment(viewer: Viewer, paymentId: string) {
  const payment = await findVisiblePayment(viewer, paymentId);
  await viewer.db.payment.delete({ where: { id: payment.id } });
  return payment;
}

async function findVisibleContainer(viewer: Viewer, containerId: string) {
  const container = await viewer.db.container.findFirst({
    where: { id: containerId, deal: visibleDealsWhere(viewer) },
    select: { id: true, dealId: true },
  });
  if (!container) throw new DealError("notFound");
  return container;
}

export async function addContainer(viewer: Viewer, dealId: string, input: ContainerInput) {
  const deal = await findVisibleDeal(viewer, dealId);
  const last = await viewer.db.container.aggregate({ where: { dealId: deal.id }, _max: { number: true } });
  return viewer.db.container.create({
    data: { dealId: deal.id, number: (last._max.number ?? 0) + 1, ...input } as never,
    select: { id: true, dealId: true, number: true },
  });
}

export async function updateContainer(viewer: Viewer, containerId: string, input: ContainerInput) {
  const container = await findVisibleContainer(viewer, containerId);
  await viewer.db.container.update({ where: { id: container.id }, data: input });
  return container;
}

export async function deleteContainer(viewer: Viewer, containerId: string) {
  const container = await findVisibleContainer(viewer, containerId);
  await viewer.db.container.delete({ where: { id: container.id } });
  return container;
}
