"use server";

import { revalidatePath } from "next/cache";
import { WorkEndReason } from "@/generated/prisma/enums";
import { requireManager, requireUser } from "../session";
import { checkIn, checkOut, endSessionsFor } from "../data/attendance";

export async function startMyDay() {
  const user = await requireUser();
  await checkIn(user.viewer);
  revalidatePath("/", "layout");
}

export async function endMyDay() {
  const user = await requireUser();
  await checkOut(user.viewer, WorkEndReason.MANUAL);
  revalidatePath("/", "layout");
}

export async function endSessionForStaff(userId: string) {
  const manager = await requireManager();
  await endSessionsFor(manager.viewer, userId);
  revalidatePath("/", "layout");
}
