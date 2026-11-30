import ExcelJS from "exceljs";

export const MAX_FILE_BYTES = 3.5 * 1024 * 1024;
export const MAX_ROWS = 5000;
const MAX_COLUMNS = 50;
const MAX_CELL_LENGTH = 1000;

export type Sheet = { headers: string[]; rows: string[][] };

export class SpreadsheetError extends Error {
  constructor(readonly code: "unsupported" | "tooBig" | "empty" | "tooManyRows" | "unreadable") {
    super(code);
  }
}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((part) => part.text).join("");
    if ("text" in value && typeof value.text === "string") return value.text;
    if ("result" in value) return cellText(value.result as ExcelJS.CellValue);
    if ("error" in value) return "";
    return "";
  }
  return String(value);
}

function clean(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, MAX_CELL_LENGTH);
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const delimiter = text.split("\n", 1)[0].split(";").length > text.split("\n", 1)[0].split(",").length ? ";" : ",";

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

async function readXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new SpreadsheetError("unreadable");
  }
  const sheet = workbook.worksheets.find((ws) => ws.actualRowCount > 0);
  if (!sheet) return [];
  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values: string[] = [];
    for (let col = 1; col <= Math.min(row.cellCount, MAX_COLUMNS); col++) {
      const cell = row.getCell(col);
      values.push(cell.isMerged && cell.master !== cell ? "" : cellText(cell.value));
    }
    rows.push(values);
  });
  return rows;
}

export async function readSpreadsheet(file: { name: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> }): Promise<Sheet> {
  const name = file.name.toLowerCase();
  const isXlsx = name.endsWith(".xlsx");
  const isCsv = name.endsWith(".csv");
  if (!isXlsx && !isCsv) throw new SpreadsheetError("unsupported");
  if (file.size > MAX_FILE_BYTES) throw new SpreadsheetError("tooBig");

  const buffer = await file.arrayBuffer();
  const raw = isXlsx ? await readXlsx(buffer) : parseCsv(new TextDecoder("utf-8").decode(buffer).replace(/^﻿/, ""));
  const rows = raw.map((r) => r.slice(0, MAX_COLUMNS).map(clean)).filter((r) => r.some((c) => c !== ""));
  if (rows.length < 2) throw new SpreadsheetError("empty");
  if (rows.length - 1 > MAX_ROWS) throw new SpreadsheetError("tooManyRows");

  const width = Math.max(...rows.map((r) => r.length));
  const pad = (r: string[]) => [...r, ...Array(width - r.length).fill("")];
  const [header, ...body] = rows.map(pad);
  const headers = header.map((h, i) => h || `#${i + 1}`);
  return { headers, rows: body };
}
