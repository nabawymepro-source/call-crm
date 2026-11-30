import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Role } from "@/generated/prisma/enums";
import { prisma } from "@/server/prisma";
import { tenantDb } from "@/server/tenant-db";
import type { Viewer } from "@/server/viewer";
import { ManagerOnlyError } from "@/server/data/attendance";
import { applyImport, guessMapping, previewImport, validMapping, type ColumnMapping } from "@/server/data/import";
import { readSpreadsheet, SpreadsheetError, type Sheet } from "@/lib/spreadsheet";
import { normalizeCompanyName } from "@/lib/company-name";

const run = Date.now().toString(36);
const tenantIds: string[] = [];

function fileFrom(name: string, data: ArrayBuffer | Uint8Array | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer };
}

async function xlsxFile(rows: ExcelJS.CellValue[][]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sheet1");
  rows.forEach((row) => sheet.addRow(row));
  return fileFrom("companies.xlsx", new Uint8Array(await workbook.xlsx.writeBuffer()));
}

describe("reading files", () => {
  it("reads xlsx headers and cells, including numbers, dates, rich text and blank rows", async () => {
    const file = await xlsxFile([
      ["Company", "Phone", "Added"],
      [{ richText: [{ text: "Nile " }, { text: "Export" }] }, 201001234567, new Date("2026-11-30T00:00:00Z")],
      [],
      ["Delta", null, null],
    ]);
    const sheet = await readSpreadsheet(file);
    expect(sheet.headers).toEqual(["Company", "Phone", "Added"]);
    expect(sheet.rows).toEqual([
      ["Nile Export", "201001234567", "2026-11-30"],
      ["Delta", "", ""],
    ]);
  });

  it("reads CSV with a BOM, quotes and semicolons", async () => {
    const csv = '﻿الشركة;التليفون\r\n"شركة ""النيل""; للتصدير";0100 123\r\nمزارع الدلتا;\r\n';
    const sheet = await readSpreadsheet(fileFrom("c.csv", csv));
    expect(sheet.headers).toEqual(["الشركة", "التليفون"]);
    expect(sheet.rows[0]).toEqual(['شركة "النيل"; للتصدير', "0100 123"]);
    expect(sheet.rows[1]).toEqual(["مزارع الدلتا", ""]);
  });

  it("rejects other formats, empty files and broken files", async () => {
    await expect(readSpreadsheet(fileFrom("c.xls", "x"))).rejects.toMatchObject({ code: "unsupported" });
    await expect(readSpreadsheet(fileFrom("c.csv", "only,header\n"))).rejects.toMatchObject({ code: "empty" });
    await expect(readSpreadsheet(fileFrom("c.xlsx", "not a zip"))).rejects.toBeInstanceOf(SpreadsheetError);
  });
});

describe("guessing columns", () => {
  it("recognises Arabic and English headers in any order", () => {
    expect(guessMapping(["Email Address", "Mobile", "Company Name", "Country"])).toEqual({
      name: 2,
      contactPerson: null,
      phone: 1,
      email: 0,
      country: 3,
    });
    expect(guessMapping(["الدولة", "اسم الشركة", "الشخص المسؤول", "رقم التليفون", "الإيميل"])).toEqual({
      name: 1,
      contactPerson: 2,
      phone: 3,
      email: 4,
      country: 0,
    });
  });

  it("ignores very short headers and keeps the word Company", () => {
    expect(guessMapping(["م", "الدولة", "اسم العميل", "رقم الموبايل", "المسؤول", "البريد الالكتروني", "ملاحظات"])).toEqual({
      name: 2,
      contactPerson: 4,
      phone: 3,
      email: 5,
      country: 1,
    });
    expect(guessMapping(["Company", "Phone", "Email"])).toMatchObject({ name: 0, phone: 1, email: 2 });
  });

  it("requires a name column and no column used twice", () => {
    const base: ColumnMapping = { name: 0, contactPerson: null, phone: 1, email: null, country: null };
    expect(validMapping(base, 2)).toBe(true);
    expect(validMapping({ ...base, name: null }, 2)).toBe(false);
    expect(validMapping({ ...base, phone: 0 }, 2)).toBe(false);
    expect(validMapping({ ...base, phone: 5 }, 2)).toBe(false);
  });
});

describe("importing companies", () => {
  let manager: Viewer;
  let staff: Viewer;
  let other: Viewer;
  const mapping: ColumnMapping = { name: 0, contactPerson: 1, phone: 2, email: 3, country: 4 };
  const sheet: Sheet = {
    headers: ["Company", "Contact", "Phone", "Email", "Country"],
    rows: [
      [`Fresh ${run}`, "Sara", "+20 111 222 3333", "sara@example.com", "Egypt"],
      [`Nile Co. ${run}`, "Omar", "01001112222", "new@example.com", ""],
      [`Totally Different Name ${run}`, "", "+20 100 555 6666", "", ""],
      [`Fresh ${run}`, "", "", "", ""],
      ["", "No name", "0100", "", ""],
      [`Bad Mail ${run}`, "", "", "not-an-email", ""],
    ],
  };

  async function makeTenant(label: string) {
    const tenant = await prisma.tenant.create({ data: { slug: `imp-${label}-${run}`, name: label } });
    tenantIds.push(tenant.id);
    const user = (name: string, role: Role) =>
      prisma.user.create({ data: { tenantId: tenant.id, email: `${name}-${run}@example.com`, name, role, passwordHash: "x" } });
    const [m, s] = await Promise.all([user(`${label}-m`, Role.MANAGER), user(`${label}-s`, Role.STAFF)]);
    const viewer = (u: { id: string; role: Role }): Viewer => ({ id: u.id, role: u.role, timeZone: "Africa/Cairo", db: tenantDb({ tenantId: tenant.id, userId: u.id }) });
    return { tenant, manager: viewer(m), staff: viewer(s) };
  }

  beforeAll(async () => {
    const a = await makeTenant("a");
    const b = await makeTenant("b");
    manager = a.manager;
    staff = a.staff;
    other = b.manager;
    await prisma.company.create({
      data: { tenantId: a.tenant.id, name: `Nile ${run}`, normalizedName: normalizeCompanyName(`Nile ${run}`), email: "kept@example.com" },
    });
    await prisma.company.create({
      data: { tenantId: a.tenant.id, name: `Known By Phone ${run}`, normalizedName: normalizeCompanyName(`Known By Phone ${run}`), phone: "01005556666", phoneDigits: "01005556666" },
    });
    await prisma.company.create({
      data: { tenantId: b.tenant.id, name: `Fresh ${run}`, normalizedName: normalizeCompanyName(`Fresh ${run}`) },
    });
  });

  afterAll(async () => {
    await prisma.company.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.user.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
    await prisma.$disconnect();
  });

  it("previews new, existing, repeated and skipped rows", async () => {
    const { rows, totals } = await previewImport(manager, sheet, mapping);
    expect(rows.map((r) => r.status)).toEqual(["new", "existing", "existing", "duplicate", "invalid", "new"]);
    expect(rows[1]).toMatchObject({ matchName: `Nile ${run}`, fills: ["contactPerson", "phone"] });
    expect(rows[2].matchName).toBe(`Known By Phone ${run}`);
    expect(rows[4].issues).toEqual(["noName"]);
    expect(rows[5].issues).toEqual(["badEmail"]);
    expect(totals).toEqual({ new: 2, existing: 2, filled: 1, duplicate: 1, invalid: 1 });
  });

  it("adds new companies and only fills blanks on existing ones", async () => {
    expect(await applyImport(manager, sheet, mapping)).toEqual({ created: 2, updated: 1 });
    const fresh = await manager.db.company.findFirstOrThrow({ where: { name: `Fresh ${run}` } });
    expect([fresh.normalizedName, fresh.phoneDigits, fresh.email]).toEqual([`fresh ${run}`, "201112223333", "sara@example.com"]);
    const nile = await manager.db.company.findFirstOrThrow({ where: { name: `Nile ${run}` } });
    expect([nile.contactPerson, nile.phone, nile.email]).toEqual(["Omar", "01001112222", "kept@example.com"]);
    const badMail = await manager.db.company.findFirstOrThrow({ where: { name: `Bad Mail ${run}` } });
    expect(badMail.email).toBeNull();
  });

  it("does nothing the second time", async () => {
    expect(await applyImport(manager, sheet, mapping)).toEqual({ created: 0, updated: 0 });
  });

  it("is for managers only and stays inside the company account", async () => {
    await expect(previewImport(staff, sheet, mapping)).rejects.toBeInstanceOf(ManagerOnlyError);
    const { rows } = await previewImport(other, sheet, mapping);
    expect(rows[0].status).toBe("existing");
    expect(rows[1].status).toBe("new");
  });
});
