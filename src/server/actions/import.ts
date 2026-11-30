"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { MAX_ROWS, readSpreadsheet, SpreadsheetError, type Sheet } from "@/lib/spreadsheet";
import { requireManager } from "../session";
import { applyImport, guessMapping, IMPORT_FIELDS, previewImport, validMapping, type ColumnMapping } from "../data/import";

export type ReadResult =
  | { ok: true; fileName: string; sheet: Sheet; mapping: ColumnMapping }
  | { ok: false; error: SpreadsheetError["code"] | "noFile" };

export async function readImportFile(formData: FormData): Promise<ReadResult> {
  await requireManager();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "noFile" };
  try {
    const sheet = await readSpreadsheet(file);
    return { ok: true, fileName: file.name.slice(0, 200), sheet, mapping: guessMapping(sheet.headers) };
  } catch (error) {
    if (error instanceof SpreadsheetError) return { ok: false, error: error.code };
    throw error;
  }
}

const sheetSchema = z.object({
  headers: z.array(z.string().max(1000)).min(1).max(50),
  rows: z.array(z.array(z.string().max(1000)).max(50)).min(1).max(MAX_ROWS),
});

const mappingSchema = z.object(
  Object.fromEntries(IMPORT_FIELDS.map((f) => [f, z.number().int().min(0).max(49).nullable()])) as Record<
    (typeof IMPORT_FIELDS)[number],
    z.ZodNullable<z.ZodNumber>
  >,
);

function parseInput(sheet: unknown, mapping: unknown) {
  const parsedSheet = sheetSchema.safeParse(sheet);
  const parsedMapping = mappingSchema.safeParse(mapping);
  if (!parsedSheet.success || !parsedMapping.success) return null;
  if (!validMapping(parsedMapping.data, parsedSheet.data.headers.length)) return null;
  return { sheet: parsedSheet.data, mapping: parsedMapping.data };
}

export async function previewImportAction(sheet: unknown, mapping: unknown) {
  const manager = await requireManager();
  const input = parseInput(sheet, mapping);
  if (!input) return { ok: false as const, error: "mapping" as const };
  return { ok: true as const, ...(await previewImport(manager.viewer, input.sheet, input.mapping)) };
}

export async function confirmImport(sheet: unknown, mapping: unknown) {
  const manager = await requireManager();
  const input = parseInput(sheet, mapping);
  if (!input) return { ok: false as const, error: "mapping" as const };
  const result = await applyImport(manager.viewer, input.sheet, input.mapping);
  revalidatePath("/", "layout");
  return { ok: true as const, ...result };
}
