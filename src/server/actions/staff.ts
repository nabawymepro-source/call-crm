"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";
import { requireManager } from "../session";
import { endSessionsFor } from "../data/attendance";

export type AddStaffState = { ok?: true; error?: "invalid" | "emailTaken" } | undefined;

const addStaffSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum([Role.MANAGER, Role.STAFF]),
  password: z.string().min(8).max(200),
});

export async function addStaff(_state: AddStaffState, formData: FormData): Promise<AddStaffState> {
  const manager = await requireManager();
  const parsed = addStaffSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };

  const { password, ...fields } = parsed.data;
  try {
    await manager.db.user.create({
      data: { ...fields, passwordHash: await bcrypt.hash(password, 10) } as Prisma.UserUncheckedCreateInput,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "emailTaken" };
    }
    throw error;
  }

  revalidatePath("/staff");
  return { ok: true };
}

export async function setStaffActive(userId: string, active: boolean) {
  const manager = await requireManager();
  if (userId === manager.id) return;

  await manager.db.user.updateMany({ where: { id: userId }, data: { active } });
  if (!active) await endSessionsFor(manager.viewer, userId);
  revalidatePath("/staff");
}
