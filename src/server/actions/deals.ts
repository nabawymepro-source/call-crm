"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ContainerStatus, DealStatus } from "@/generated/prisma/enums";
import { parseDateTimeInput } from "@/lib/time";
import { CURRENCIES, parseAmount } from "@/lib/money";
import { requireManager, requireUser } from "../session";
import {
  addContainer,
  addPayment,
  createDeal,
  DealError,
  deleteContainer,
  deleteDeal,
  deletePayment,
  setPaymentPaid,
  updateContainer,
  updateDeal,
} from "../data/deals";

type FieldError = "invalid" | "amount" | "title" | "date" | DealError["code"];
export type DealFormState = { error?: FieldError; ok?: number } | undefined;

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const dealSchema = z.object({
  companyId: z.string().trim().max(100).optional().default(""),
  callId: optional(100),
  ownerId: optional(100),
  title: z.string().trim().max(200).optional().default(""),
  totalAmount: z.string().max(40).optional().default(""),
  currency: z.enum(CURRENCIES),
  status: z.enum([DealStatus.ACTIVE, DealStatus.COMPLETED, DealStatus.CANCELLED]).optional().default(DealStatus.ACTIVE),
  notes: optional(5000),
});

function refresh() {
  revalidatePath("/", "layout");
}

async function guard<T>(work: () => Promise<T>): Promise<T | DealFormState> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof DealError) return { error: error.code };
    throw error;
  }
}

export async function saveDeal(dealId: string | null, _state: DealFormState, formData: FormData): Promise<DealFormState> {
  const user = await requireUser();
  const parsed = dealSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  const data = parsed.data;
  if (!data.title) return { error: "title" };
  const totalAmount = parseAmount(data.totalAmount);
  if (totalAmount === null) return { error: "amount" };

  const fields = { ownerId: data.ownerId, title: data.title, totalAmount, currency: data.currency, status: data.status, notes: data.notes };
  const result = await guard(() =>
    dealId
      ? updateDeal(user.viewer, dealId, fields)
      : createDeal(user.viewer, { ...fields, companyId: data.companyId, callId: data.callId }),
  );
  if (result && "error" in result) return result;
  refresh();
  redirect(`/deals/${dealId ?? (result as { id: string }).id}`);
}

export async function removeDeal(dealId: string): Promise<DealFormState> {
  const manager = await requireManager();
  const result = await guard(() => deleteDeal(manager.viewer, dealId));
  if (result && "error" in result) return result;
  refresh();
  redirect("/deals");
}

const paymentSchema = z.object({
  amount: z.string().max(40),
  dueOn: z.string().max(20),
  paid: z.string().optional(),
  notes: optional(500),
});

export async function savePayment(dealId: string, _state: DealFormState, formData: FormData): Promise<DealFormState> {
  const user = await requireUser();
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  const amount = parseAmount(parsed.data.amount);
  if (amount === null) return { error: "amount" };
  const dueOn = parseDateTimeInput(parsed.data.dueOn, user.viewer.timeZone);
  if (!dueOn) return { error: "date" };
  const result = await guard(() =>
    addPayment(user.viewer, dealId, { amount, dueOn, paidAt: parsed.data.paid ? new Date() : null, notes: parsed.data.notes }),
  );
  if (result && "error" in result) return result;
  refresh();
  return { ok: Date.now() };
}

export async function togglePaymentPaid(paymentId: string, paid: boolean) {
  const user = await requireUser();
  await guard(() => setPaymentPaid(user.viewer, paymentId, paid));
  refresh();
}

export async function removePayment(paymentId: string) {
  const user = await requireUser();
  await guard(() => deletePayment(user.viewer, paymentId));
  refresh();
}

const containerStatuses = [
  ContainerStatus.PREPARING_DOCS,
  ContainerStatus.DOCS_READY,
  ContainerStatus.SHIPPED,
  ContainerStatus.ARRIVED,
  ContainerStatus.DELIVERED,
] as const;

const containerSchema = z.object({
  status: z.enum(containerStatuses).optional().default(ContainerStatus.PREPARING_DOCS),
  reference: optional(100),
  notes: optional(500),
});

export async function saveContainer(
  dealId: string,
  containerId: string | null,
  _state: DealFormState,
  formData: FormData,
): Promise<DealFormState> {
  const user = await requireUser();
  const parsed = containerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  const result = await guard(() =>
    containerId ? updateContainer(user.viewer, containerId, parsed.data) : addContainer(user.viewer, dealId, parsed.data),
  );
  if (result && "error" in result) return result;
  refresh();
  return { ok: Date.now() };
}

export async function removeContainer(containerId: string) {
  const user = await requireUser();
  await guard(() => deleteContainer(user.viewer, containerId));
  refresh();
}
