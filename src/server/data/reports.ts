import { CallResult } from "@/generated/prisma/enums";
import { dayRangeInZone, parseDateTimeInput, toDateInput } from "@/lib/time";
import { isManager, type Viewer } from "../viewer";
import { ManagerOnlyError } from "./attendance";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const RECENT_LIMIT = 8;
const COMPANY_LIMIT = 500;

export type ReportFilters = {
  from: string;
  to: string;
  userId: string | null;
  productId: string | null;
  result: CallResult | null;
};

export type ReportRange = { start: Date; end: Date; days: string[] };

const RESULTS = Object.values(CallResult) as CallResult[];

function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function validDate(value: unknown, timeZone: string): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && parseDateTimeInput(value, timeZone) ? value : null;
}

export function parseReportFilters(params: Record<string, string | string[] | undefined>, timeZone: string, now = new Date()) {
  const today = toDateInput(now, timeZone);
  let from = validDate(params.from, timeZone) ?? today;
  let to = validDate(params.to, timeZone) ?? from;
  if (to > today) to = today;
  if (from > to) [from, to] = [to, from];
  if (from < shiftDate(to, -MAX_RANGE_DAYS)) from = shiftDate(to, -MAX_RANGE_DAYS);
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 100) : null);
  const result = RESULTS.includes(params.result as CallResult) ? (params.result as CallResult) : null;
  return { from, to, userId: text(params.userId), productId: text(params.productId), result } satisfies ReportFilters;
}

export function reportRange(from: string, to: string, timeZone: string): ReportRange {
  const start = dayRangeInZone(new Date(parseDateTimeInput(from, timeZone)!.getTime() + DAY_MS / 2), timeZone).start;
  const end = dayRangeInZone(new Date(parseDateTimeInput(to, timeZone)!.getTime() + DAY_MS / 2), timeZone).end;
  const days: string[] = [];
  for (let day = from; day <= to; day = shiftDate(day, 1)) days.push(day);
  return { start, end, days };
}

export function previousRange(from: string, to: string) {
  const length = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
  return { from: shiftDate(from, -length), to: shiftDate(from, -1) };
}

function callsWhere(filters: ReportFilters, range: { start: Date; end: Date }) {
  return {
    calledAt: { gte: range.start, lt: range.end },
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.result ? { result: filters.result } : {}),
    ...(filters.productId ? { products: { some: { productId: filters.productId } } } : {}),
  };
}

type Totals = { calls: number; companies: number; interested: number; notInterested: number; other: number };

function totalsOf(calls: { result: CallResult; companyId: string }[]): Totals {
  return {
    calls: calls.length,
    companies: new Set(calls.map((c) => c.companyId)).size,
    interested: calls.filter((c) => c.result === CallResult.INTERESTED).length,
    notInterested: calls.filter((c) => c.result === CallResult.NOT_INTERESTED).length,
    other: calls.filter((c) => c.result === CallResult.NO_ANSWER || c.result === CallResult.CALL_BACK).length,
  };
}

function requireManagerViewer(viewer: Viewer) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Reports are for managers only");
}

export async function teamReport(viewer: Viewer, filters: ReportFilters) {
  requireManagerViewer(viewer);
  const range = reportRange(filters.from, filters.to, viewer.timeZone);
  const prev = previousRange(filters.from, filters.to);
  const prevRange = reportRange(prev.from, prev.to, viewer.timeZone);
  const select = { id: true, calledAt: true, result: true, companyId: true, userId: true } as const;

  const [calls, previousCalls, people, interestLinks, recent] = await Promise.all([
    viewer.db.call.findMany({ where: callsWhere(filters, range), select }),
    viewer.db.call.findMany({ where: callsWhere(filters, prevRange), select }),
    viewer.db.user.findMany({ select: { id: true, name: true, role: true, active: true }, orderBy: { name: "asc" } }),
    viewer.db.callProduct.findMany({
      where: { call: callsWhere(filters, range) },
      select: { productId: true, call: { select: { companyId: true } } },
    }),
    viewer.db.call.findMany({
      where: callsWhere(filters, range),
      orderBy: { calledAt: "desc" },
      take: RECENT_LIMIT,
      select: {
        id: true,
        calledAt: true,
        result: true,
        notes: true,
        company: { select: { id: true, name: true } },
        user: { select: { name: true } },
      },
    }),
  ]);

  const dayOf = (date: Date) => toDateInput(date, viewer.timeZone);
  const series = range.days.map((day) => totalsOf(calls.filter((c) => dayOf(c.calledAt) === day)));

  const staff = people
    .map((person) => ({ ...person, ...totalsOf(calls.filter((c) => c.userId === person.id)) }))
    .filter((row) => row.active || row.calls > 0)
    .filter((row) => !filters.userId || row.id === filters.userId)
    .sort((a, b) => b.calls - a.calls || a.name.localeCompare(b.name));

  const companiesByProduct = new Map<string, Set<string>>();
  for (const link of interestLinks) {
    const set = companiesByProduct.get(link.productId) ?? new Set<string>();
    set.add(link.call.companyId);
    companiesByProduct.set(link.productId, set);
  }
  const productCounts = new Map([...companiesByProduct].map(([productId, set]) => [productId, set.size]));

  return {
    range,
    totals: totalsOf(calls),
    previous: totalsOf(previousCalls),
    series,
    staff,
    productInterest: productCounts,
    recent: recent.map(({ user, ...call }) => ({ ...call, callerName: user.name })),
  };
}

export async function reportCompanies(viewer: Viewer, filters: ReportFilters) {
  requireManagerViewer(viewer);
  const range = reportRange(filters.from, filters.to, viewer.timeZone);
  const where = callsWhere(filters, range);

  const calls = await viewer.db.call.findMany({
    where,
    orderBy: { calledAt: "desc" },
    take: COMPANY_LIMIT * 4,
    select: {
      calledAt: true,
      result: true,
      notes: true,
      otherProducts: true,
      user: { select: { name: true } },
      products: { select: { product: { select: { name: true } } } },
      company: { select: { id: true, name: true, contactPerson: true, phone: true, email: true, country: true } },
    },
  });

  const byCompany = new Map<
    string,
    {
      company: (typeof calls)[number]["company"];
      callCount: number;
      last: (typeof calls)[number];
      products: Set<string>;
    }
  >();
  for (const call of calls) {
    const entry = byCompany.get(call.company.id);
    const names = [...call.products.map((p) => p.product.name), ...(call.otherProducts ? [call.otherProducts] : [])];
    if (entry) {
      entry.callCount += 1;
      names.forEach((n) => entry.products.add(n));
    } else {
      byCompany.set(call.company.id, { company: call.company, callCount: 1, last: call, products: new Set(names) });
    }
  }

  return [...byCompany.values()].slice(0, COMPANY_LIMIT).map(({ company, callCount, last, products }) => ({
    ...company,
    callCount,
    lastCalledAt: last.calledAt,
    lastResult: last.result,
    lastNotes: last.notes,
    lastCaller: last.user.name,
    products: [...products],
  }));
}

export type ReportCompany = Awaited<ReturnType<typeof reportCompanies>>[number];

function csvCell(value: string | number | null | undefined) {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function companiesCsv(
  rows: ReportCompany[],
  headers: string[],
  formatDate: (d: Date) => string,
  resultLabel: (r: CallResult) => string,
) {
  const lines = [
    headers.map(csvCell).join(","),
    ...rows.map((r) =>
      [
        r.name,
        r.contactPerson,
        r.phone,
        r.email,
        r.country,
        r.callCount,
        formatDate(r.lastCalledAt),
        resultLabel(r.lastResult),
        r.lastCaller,
        r.products.join(" / "),
        r.lastNotes,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  return `﻿${lines.join("\r\n")}\r\n`;
}
