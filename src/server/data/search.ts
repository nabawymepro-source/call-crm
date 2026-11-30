import type { CallResult } from "@/generated/prisma/enums";
import { normalizeCompanyName } from "@/lib/company-name";
import { phoneSearchKey } from "@/lib/phone";
import { isManager, visibleCallsWhere, type Viewer } from "../viewer";

const RESULT_LIMIT = 25;
const MIN_NOTES_QUERY = 3;

export type StaffSearchResult = {
  id: string;
  name: string;
  called: boolean;
  lastCalledAt: Date | null;
  calledByMe: boolean;
};

export type ManagerSearchResult = StaffSearchResult & {
  phone: string | null;
  contactPerson: string | null;
  callCount: number;
  callers: string[];
  lastCall: { result: CallResult; notes: string; callerName: string } | null;
};

export type SearchResults =
  | { kind: "staff"; results: StaffSearchResult[] }
  | { kind: "manager"; results: ManagerSearchResult[] };

function matchWhere(viewer: Viewer, query: string) {
  const conditions: object[] = [];
  const nameKey = normalizeCompanyName(query);
  if (nameKey.length >= 2) {
    const tokens = nameKey.split(" ").filter(Boolean);
    conditions.push({ AND: tokens.map((token) => ({ normalizedName: { contains: token } })) });
  }
  const phoneKey = phoneSearchKey(query);
  if (phoneKey) conditions.push({ phoneDigits: { contains: phoneKey } });
  if (query.trim().length >= MIN_NOTES_QUERY) {
    conditions.push({
      calls: { some: { ...visibleCallsWhere(viewer), notes: { contains: query.trim(), mode: "insensitive" } } },
    });
  }
  return conditions.length ? { OR: conditions } : null;
}

function rank(query: string, name: string) {
  const q = normalizeCompanyName(query);
  const n = normalizeCompanyName(name);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (n.includes(q)) return 2;
  return 3;
}

export async function searchBeforeCall(viewer: Viewer, query: string): Promise<SearchResults> {
  const where = matchWhere(viewer, query);
  const manager = isManager(viewer);
  if (!where) return manager ? { kind: "manager", results: [] } : { kind: "staff", results: [] };

  const companies = await viewer.db.company.findMany({
    where,
    select: { id: true, name: true, phone: true, contactPerson: true },
    take: RESULT_LIMIT * 2,
  });
  companies.sort((a, b) => rank(query, a.name) - rank(query, b.name) || a.name.localeCompare(b.name));
  const top = companies.slice(0, RESULT_LIMIT);
  const ids = top.map((c) => c.id);

  const [allCalls, myCalls] = await Promise.all([
    viewer.db.call.groupBy({
      by: ["companyId"],
      where: { companyId: { in: ids } },
      _count: { _all: true },
      _max: { calledAt: true },
    }),
    viewer.db.call.groupBy({ by: ["companyId"], where: { companyId: { in: ids }, userId: viewer.id }, _count: { _all: true } }),
  ]);
  const totals = new Map(allCalls.map((row) => [row.companyId, row]));
  const mine = new Set(myCalls.map((row) => row.companyId));

  const base = top.map((company) => {
    const total = totals.get(company.id);
    return {
      id: company.id,
      name: company.name,
      called: Boolean(total),
      lastCalledAt: total?._max.calledAt ?? null,
      calledByMe: mine.has(company.id),
    };
  });

  if (!manager) return { kind: "staff", results: base };

  const [latest, callerPairs] = await Promise.all([
    viewer.db.call.findMany({
      where: { companyId: { in: ids } },
      orderBy: { calledAt: "desc" },
      distinct: ["companyId"],
      select: { companyId: true, result: true, notes: true, user: { select: { name: true } } },
    }),
    viewer.db.call.findMany({
      where: { companyId: { in: ids } },
      distinct: ["companyId", "userId"],
      select: { companyId: true, user: { select: { name: true } } },
    }),
  ]);
  const latestByCompany = new Map(latest.map((call) => [call.companyId, call]));
  const callersByCompany = new Map<string, string[]>();
  for (const pair of callerPairs) {
    callersByCompany.set(pair.companyId, [...(callersByCompany.get(pair.companyId) ?? []), pair.user.name]);
  }

  return {
    kind: "manager",
    results: base.map((result, index) => {
      const last = latestByCompany.get(result.id);
      return {
        ...result,
        phone: top[index].phone,
        contactPerson: top[index].contactPerson,
        callCount: totals.get(result.id)?._count._all ?? 0,
        callers: callersByCompany.get(result.id) ?? [],
        lastCall: last ? { result: last.result, notes: last.notes, callerName: last.user.name } : null,
      };
    }),
  };
}
