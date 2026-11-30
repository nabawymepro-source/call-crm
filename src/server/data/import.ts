import { z } from "zod";
import { normalizeCompanyName, normalizeText } from "@/lib/company-name";
import { phoneDigits, phoneSearchKey } from "@/lib/phone";
import type { Sheet } from "@/lib/spreadsheet";
import { isManager, type Viewer } from "../viewer";
import { ManagerOnlyError } from "./attendance";

export const IMPORT_FIELDS = ["name", "contactPerson", "phone", "email", "country"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type ColumnMapping = Record<ImportField, number | null>;
type ContactField = Exclude<ImportField, "name">;

const HEADER_HINTS: Record<ImportField, string[]> = {
  name: ["company", "company name", "name", "organization", "organisation", "business", "client", "customer", "اسم الشركه", "الشركه", "اسم", "العميل", "اسم العميل", "المؤسسه"],
  contactPerson: ["contact", "contact person", "contact name", "person", "owner", "manager", "الشخص المسوول", "المسوول", "جهه الاتصال", "اسم المسوول", "الشخص"],
  phone: ["phone", "phone number", "mobile", "tel", "telephone", "whatsapp", "number", "التليفون", "الهاتف", "الموبايل", "رقم", "رقم التليفون", "رقم الهاتف", "الجوال", "واتساب"],
  email: ["email", "e-mail", "mail", "email address", "الايميل", "البريد", "البريد الالكتروني", "ايميل"],
  country: ["country", "nation", "location", "الدوله", "البلد", "الدول"],
};

const MIN_PARTIAL_LENGTH = 3;

function headerScore(header: string, hints: string[], exact: boolean) {
  if (!header) return 0;
  let best = 0;
  for (const hint of hints) {
    if (header === hint) best = Math.max(best, 1000);
    else if (!exact && hint.length >= MIN_PARTIAL_LENGTH && header.length >= MIN_PARTIAL_LENGTH && header.includes(hint)) {
      best = Math.max(best, hint.length);
    }
  }
  return best;
}

export function guessMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map(normalizeText);
  const used = new Set<number>();
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, null])) as ColumnMapping;

  for (const exact of [true, false]) {
    for (const field of IMPORT_FIELDS) {
      if (mapping[field] !== null) continue;
      const hints = HEADER_HINTS[field].map(normalizeText);
      let bestIndex = -1;
      let bestScore = 0;
      normalized.forEach((header, index) => {
        if (used.has(index)) return;
        const score = headerScore(header, hints, exact);
        if (score > bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      });
      if (bestIndex >= 0) {
        mapping[field] = bestIndex;
        used.add(bestIndex);
      }
    }
  }
  return mapping;
}

export type RowStatus = "new" | "existing" | "duplicate" | "invalid";
export type RowIssue = "noName" | "badEmail";

export type AnalyzedRow = {
  row: number;
  name: string;
  status: RowStatus;
  issues: RowIssue[];
  matchName: string | null;
  fills: ContactField[];
};

type Candidate = { name: string } & Record<ContactField, string | null>;

const emailSchema = z.string().email();

function readRow(cells: string[], mapping: ColumnMapping) {
  const get = (field: ImportField) => {
    const index = mapping[field];
    const value = index === null ? "" : (cells[index] ?? "").trim();
    return value || null;
  };
  const issues: RowIssue[] = [];
  let email = get("email");
  if (email && !emailSchema.safeParse(email).success) {
    issues.push("badEmail");
    email = null;
  }
  const candidate: Candidate = {
    name: get("name") ?? "",
    contactPerson: get("contactPerson"),
    phone: get("phone"),
    email: email?.toLowerCase() ?? null,
    country: get("country"),
  };
  if (!candidate.name) issues.push("noName");
  return { candidate, issues };
}

const CONTACT_FIELDS: ContactField[] = ["contactPerson", "phone", "email", "country"];

function blanksFilled(existing: Record<ContactField, string | null>, incoming: Candidate) {
  return CONTACT_FIELDS.filter((f) => !existing[f] && incoming[f]);
}

function requireManagerViewer(viewer: Viewer) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can import");
}

export function validMapping(mapping: ColumnMapping, columnCount: number) {
  if (mapping.name === null) return false;
  const used = IMPORT_FIELDS.map((f) => mapping[f]).filter((v): v is number => v !== null);
  return used.every((i) => Number.isInteger(i) && i >= 0 && i < columnCount) && new Set(used).size === used.length;
}

async function plan(viewer: Viewer, sheet: Sheet, mapping: ColumnMapping) {
  const existing = await viewer.db.company.findMany({
    select: { id: true, name: true, normalizedName: true, phoneDigits: true, contactPerson: true, phone: true, email: true, country: true },
  });
  const byName = new Map(existing.map((c) => [c.normalizedName, c]));
  const byPhone = new Map<string, (typeof existing)[number]>();
  for (const c of existing) {
    const key = c.phoneDigits ? phoneSearchKey(c.phoneDigits) : null;
    if (key) byPhone.set(key, c);
  }

  const seenInFile = new Map<string, number>();
  const toCreate: Candidate[] = [];
  const toUpdate = new Map<string, Partial<Record<ContactField, string>>>();
  const rows: AnalyzedRow[] = [];

  sheet.rows.forEach((cells, index) => {
    const rowNumber = index + 2;
    const { candidate, issues } = readRow(cells, mapping);
    if (!candidate.name) {
      rows.push({ row: rowNumber, name: "", status: "invalid", issues, matchName: null, fills: [] });
      return;
    }

    const nameKey = normalizeCompanyName(candidate.name);
    const phoneKey = phoneSearchKey(candidate.phone ?? "");
    const firstRow = seenInFile.get(nameKey) ?? (phoneKey ? seenInFile.get(`phone:${phoneKey}`) : undefined);
    if (firstRow !== undefined) {
      rows.push({ row: rowNumber, name: candidate.name, status: "duplicate", issues, matchName: null, fills: [] });
      return;
    }
    seenInFile.set(nameKey, rowNumber);
    if (phoneKey) seenInFile.set(`phone:${phoneKey}`, rowNumber);

    const match = byName.get(nameKey) ?? (phoneKey ? byPhone.get(phoneKey) : undefined);
    if (match) {
      const fills = blanksFilled(match, candidate);
      if (fills.length > 0) {
        toUpdate.set(match.id, { ...toUpdate.get(match.id), ...Object.fromEntries(fills.map((f) => [f, candidate[f]!])) });
      }
      rows.push({ row: rowNumber, name: candidate.name, status: "existing", issues, matchName: match.name, fills });
      return;
    }

    toCreate.push(candidate);
    rows.push({ row: rowNumber, name: candidate.name, status: "new", issues, matchName: null, fills: [] });
  });

  return { rows, toCreate, toUpdate };
}

export async function previewImport(viewer: Viewer, sheet: Sheet, mapping: ColumnMapping) {
  requireManagerViewer(viewer);
  const { rows } = await plan(viewer, sheet, mapping);
  const count = (status: RowStatus) => rows.filter((r) => r.status === status).length;
  return {
    rows,
    totals: {
      new: count("new"),
      existing: count("existing"),
      filled: rows.filter((r) => r.status === "existing" && r.fills.length > 0).length,
      duplicate: count("duplicate"),
      invalid: count("invalid"),
    },
  };
}

export async function applyImport(viewer: Viewer, sheet: Sheet, mapping: ColumnMapping) {
  requireManagerViewer(viewer);
  const { toCreate, toUpdate } = await plan(viewer, sheet, mapping);

  if (toCreate.length > 0) {
    await viewer.db.company.createMany({
      data: toCreate.map((c) => ({
        ...c,
        name: c.name.slice(0, 200),
        normalizedName: normalizeCompanyName(c.name),
        phoneDigits: phoneDigits(c.phone),
      })) as never,
    });
  }
  for (const [id, fields] of toUpdate) {
    await viewer.db.company.update({
      where: { id },
      data: { ...fields, ...(fields.phone ? { phoneDigits: phoneDigits(fields.phone) } : {}) },
    });
  }
  return { created: toCreate.length, updated: toUpdate.size };
}
