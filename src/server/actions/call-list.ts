"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireManager } from "../session";
import { AssignmentError, assignCompanies, distributeCompanies } from "../data/call-list";

export type AssignResult = { ok: true; count: number } | { ok: false; error: AssignmentError["code"] | "invalid" };

const ids = z.array(z.string().min(1).max(100)).max(1000);

export async function assignAction(companyIds: unknown, userId: unknown): Promise<AssignResult> {
  const manager = await requireManager();
  const parsedIds = ids.safeParse(companyIds);
  const parsedUser = z.string().min(1).max(100).nullable().safeParse(userId);
  if (!parsedIds.success || !parsedUser.success) return { ok: false, error: "invalid" };
  try {
    const count = await assignCompanies(manager.viewer, parsedIds.data, parsedUser.data);
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch (error) {
    if (error instanceof AssignmentError) return { ok: false, error: error.code };
    throw error;
  }
}

export async function distributeAction(companyIds: unknown, userIds: unknown): Promise<AssignResult> {
  const manager = await requireManager();
  const parsedIds = ids.safeParse(companyIds);
  const parsedUsers = ids.safeParse(userIds);
  if (!parsedIds.success || !parsedUsers.success) return { ok: false, error: "invalid" };
  try {
    const count = await distributeCompanies(manager.viewer, parsedIds.data, parsedUsers.data);
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch (error) {
    if (error instanceof AssignmentError) return { ok: false, error: error.code };
    throw error;
  }
}
