"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { CallResult } from "@/generated/prisma/enums";
import { parseDateTimeInput } from "@/lib/time";
import { requireManager, requireUser } from "../session";
import { suggestCompanies } from "../data/companies";
import {
  createCall,
  deleteCall,
  InvalidReferenceError,
  setFollowUpDone,
  updateCall,
  type CallInput,
} from "../data/calls";

type SaveCallError = "companyRequired" | "notesRequired" | "resultRequired" | "invalid";

export type SaveCallState = { error?: SaveCallError } | undefined;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const textOrEmpty = (max: number) => z.string().trim().max(max).optional().default("");

const callSchema = z.object({
  companyId: textOrEmpty(100),
  companyName: textOrEmpty(200),
  contactPerson: optionalText(120),
  phone: optionalText(40),
  email: optionalText(200),
  country: optionalText(80),
  calledAt: z.string().min(1),
  result: z.enum([CallResult.INTERESTED, CallResult.NOT_INTERESTED, CallResult.NO_ANSWER, CallResult.CALL_BACK]),
  notes: z.string().trim().min(1).max(5000),
  otherProducts: optionalText(300),
  followUpOn: textOrEmpty(20),
  returnTo: textOrEmpty(300),
});

function safeReturnPath(value: string, fallback: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function firstIssue(formData: FormData): SaveCallError {
  if (!String(formData.get("companyId") ?? "").trim() && !String(formData.get("companyName") ?? "").trim()) {
    return "companyRequired";
  }
  if (!formData.get("result")) return "resultRequired";
  if (!String(formData.get("notes") ?? "").trim()) return "notesRequired";
  return "invalid";
}

export async function saveCall(callId: string | null, _state: SaveCallState, formData: FormData): Promise<SaveCallState> {
  const user = await requireUser();
  const parsed = callSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(formData) };

  const data = parsed.data;
  const calledAt = parseDateTimeInput(data.calledAt, user.viewer.timeZone);
  const followUpOn = data.followUpOn ? parseDateTimeInput(data.followUpOn, user.viewer.timeZone) : null;
  if (!calledAt || (data.followUpOn && !followUpOn)) return { error: "invalid" };
  if (!data.companyId && !data.companyName) return { error: "companyRequired" };

  const input: CallInput = {
    company: data.companyId ? { kind: "existing", companyId: data.companyId } : { kind: "new", name: data.companyName },
    contact: { contactPerson: data.contactPerson, phone: data.phone, email: data.email, country: data.country },
    calledAt,
    result: data.result,
    notes: data.notes,
    productIds: formData.getAll("productIds").map(String).filter(Boolean),
    otherProducts: data.otherProducts,
    followUpOn,
  };

  let saved: { id: string; companyId: string };
  try {
    saved = callId ? await updateCall(user.viewer, callId, input) : await createCall(user.viewer, input);
  } catch (error) {
    if (error instanceof InvalidReferenceError) return { error: "invalid" };
    throw error;
  }

  revalidatePath("/", "layout");
  redirect(safeReturnPath(data.returnTo, `/companies/${saved.companyId}`));
}

export async function removeCall(callId: string) {
  const manager = await requireManager();
  const call = await deleteCall(manager.viewer, callId);
  revalidatePath("/", "layout");
  redirect(`/companies/${call.companyId}`);
}

export async function toggleFollowUp(callId: string, done: boolean) {
  const user = await requireUser();
  await setFollowUpDone(user.viewer, callId, done);
  revalidatePath("/", "layout");
}

export async function findCompanies(text: string) {
  const user = await requireUser();
  return suggestCompanies(user.viewer, String(text).slice(0, 200));
}
