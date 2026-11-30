"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requireManager } from "../session";

export type ProductState = { ok?: true; error?: "invalid" | "nameTaken" } | undefined;

const productSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export async function addProduct(_state: ProductState, formData: FormData): Promise<ProductState> {
  const manager = await requireManager();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };

  const last = await manager.db.product.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  try {
    await manager.db.product.create({ data: { ...parsed.data, sortOrder: (last?.sortOrder ?? 0) + 1 } as never });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "nameTaken" };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateProduct(productId: string, _state: ProductState, formData: FormData): Promise<ProductState> {
  const manager = await requireManager();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  try {
    const result = await manager.db.product.updateMany({ where: { id: productId }, data: parsed.data });
    if (result.count === 0) return { error: "invalid" };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "nameTaken" };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setProductActive(productId: string, active: boolean) {
  const manager = await requireManager();
  await manager.db.product.updateMany({ where: { id: productId }, data: { active } });
  revalidatePath("/", "layout");
}
