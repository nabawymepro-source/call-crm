"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Role } from "@/generated/prisma/enums";
import { createSession, requireManager, requireUser } from "../session";
import { AccountError, changeOwnPassword, resetPassword, updateStaffMember } from "../data/accounts";

type AccountErrorCode = AccountError["code"] | "invalid" | "mismatch";
export type AccountFormState = { ok?: true; error?: AccountErrorCode } | undefined;

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().max(200),
  confirmPassword: z.string().max(200),
});

export async function changePassword(_state: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const user = await requireUser();
  const parsed = passwordChangeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  if (parsed.data.newPassword !== parsed.data.confirmPassword) return { error: "mismatch" };

  try {
    const version = await changeOwnPassword(user.viewer, parsed.data.currentPassword, parsed.data.newPassword);
    await createSession({ userId: user.id, tenantId: user.tenantId, version });
  } catch (error) {
    if (error instanceof AccountError) return { error: error.code };
    throw error;
  }
  return { ok: true };
}

const staffSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum([Role.MANAGER, Role.STAFF]),
});

export async function saveStaffMember(userId: string, _state: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const manager = await requireManager();
  const parsed = staffSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  try {
    await updateStaffMember(manager.viewer, userId, parsed.data);
  } catch (error) {
    if (error instanceof AccountError) return { error: error.code };
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/staff");
}

export async function resetStaffPassword(userId: string, _state: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const manager = await requireManager();
  const password = String(formData.get("password") ?? "");
  try {
    await resetPassword(manager.viewer, userId, password);
  } catch (error) {
    if (error instanceof AccountError) return { error: error.code };
    throw error;
  }
  return { ok: true };
}
