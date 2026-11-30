"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireManager, requireUser } from "../session";
import { CompanyActionError, deleteCompany, mergeCompanies, updateCompany } from "../data/companies";

export type CompanyFormState = { error?: CompanyActionError["code"] | "invalid" } | undefined;

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const companySchema = z.object({
  name: z.string().trim().min(1).max(200),
  contactPerson: optional(120),
  phone: optional(40),
  email: optional(200),
  country: optional(80),
});

export async function saveCompany(companyId: string, _state: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  const user = await requireUser();
  const parsed = companySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  try {
    await updateCompany(user.viewer, companyId, parsed.data);
  } catch (error) {
    if (error instanceof CompanyActionError) return { error: error.code };
    throw error;
  }
  revalidatePath("/", "layout");
  redirect(`/companies/${companyId}`);
}

export async function mergeCompany(sourceId: string, targetId: string): Promise<CompanyFormState> {
  const manager = await requireManager();
  try {
    await mergeCompanies(manager.viewer, sourceId, String(targetId));
  } catch (error) {
    if (error instanceof CompanyActionError) return { error: error.code };
    throw error;
  }
  revalidatePath("/", "layout");
  redirect(`/companies/${targetId}`);
}

export async function removeCompany(companyId: string): Promise<CompanyFormState> {
  const manager = await requireManager();
  try {
    await deleteCompany(manager.viewer, companyId);
  } catch (error) {
    if (error instanceof CompanyActionError) return { error: error.code };
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/companies");
}
