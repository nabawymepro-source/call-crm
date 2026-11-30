import { requireManager } from "@/server/session";
import { companiesCsv, parseReportFilters, reportCompanies } from "@/server/data/reports";
import { getFormatters, getT } from "@/i18n/server";

export async function GET(request: Request) {
  const manager = await requireManager();
  const tz = manager.viewer.timeZone;
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const filters = parseReportFilters(params, tz);
  const [t, fmt, rows] = await Promise.all([getT(), getFormatters(tz), reportCompanies(manager.viewer, filters)]);
  const h = t.dashboard.csv;

  const csv = companiesCsv(
    rows,
    [h.name, h.contactPerson, h.phone, h.email, h.country, h.calls, h.lastCall, h.lastResult, h.caller, h.products, h.notes],
    fmt.date,
    (r) => t.results[r],
  );

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="companies-${filters.from}-to-${filters.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
