import ExcelJS from "exceljs";
import { requireManager } from "@/server/session";
import { getLocale, getT } from "@/i18n/server";

const EXAMPLES = {
  ar: [
    ["شركة النيل للتصدير", "عمر حسن", "+20 100 123 4567", "omar@example.com", "مصر"],
    ["مزارع الدلتا", "", "01001234568", "", "مصر"],
  ],
  en: [
    ["Nile Export Co.", "Omar Hassan", "+20 100 123 4567", "omar@example.com", "Egypt"],
    ["Delta Farms", "", "01001234568", "", "Egypt"],
  ],
};

export async function GET() {
  await requireManager();
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const f = t.importer.fields;

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(t.importer.title, { views: [{ rightToLeft: locale === "ar", state: "frozen", ySplit: 1 }] });
  sheet.columns = [f.name, f.contactPerson, f.phone, f.email, f.country].map((header) => ({ header, width: 28 }));
  sheet.getRow(1).font = { bold: true };
  sheet.getColumn(3).numFmt = "@";
  for (const row of EXAMPLES[locale]) sheet.addRow(row);

  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="companies-template.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
