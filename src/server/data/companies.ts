import { normalizeCompanyName } from "@/lib/company-name";
import { phoneSearchKey } from "@/lib/phone";
import { isManager, visibleCallsWhere, type Viewer } from "../viewer";

const SUGGESTION_LIMIT = 6;

export async function suggestCompanies(viewer: Viewer, text: string) {
  const normalized = normalizeCompanyName(text);
  if (normalized.length < 2) return { matches: [], exact: null };

  const tokens = normalized.split(" ").filter((t) => t.length >= 2);
  const matches = await viewer.db.company.findMany({
    where: {
      OR: [
        { normalizedName: { contains: normalized } },
        ...tokens.map((token) => ({ normalizedName: { contains: token } })),
      ],
    },
    select: { id: true, name: true, normalizedName: true, contactPerson: true, phone: true, email: true, country: true },
    orderBy: { name: "asc" },
    take: 25,
  });

  const ranked = matches
    .map((company) => ({ company, score: similarity(normalized, company.normalizedName) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, SUGGESTION_LIMIT)
    .map(({ company: { normalizedName: _n, ...company } }) => company);

  const exact = matches.find((c) => c.normalizedName === normalized);
  return { matches: ranked, exact: exact ? { id: exact.id, name: exact.name } : null };
}

function similarity(query: string, candidate: string) {
  if (candidate === query) return 3;
  if (candidate.startsWith(query)) return 2;
  if (candidate.includes(query)) return 1.5;
  const words = new Set(candidate.split(" "));
  return query.split(" ").filter((w) => words.has(w)).length / Math.max(words.size, 1);
}

function companySearchWhere(q: string | undefined) {
  const text = q?.trim();
  if (!text) return {};
  const normalized = normalizeCompanyName(text);
  const phoneKey = phoneSearchKey(text);
  return {
    OR: [
      ...(normalized ? [{ normalizedName: { contains: normalized } }] : []),
      ...(phoneKey ? [{ phoneDigits: { contains: phoneKey } }] : []),
      { contactPerson: { contains: text, mode: "insensitive" as const } },
    ],
  };
}

export async function listCompanies(viewer: Viewer, q?: string) {
  const callsWhere = visibleCallsWhere(viewer);
  const companies = await viewer.db.company.findMany({
    where: {
      ...companySearchWhere(q),
      ...(isManager(viewer) ? {} : { calls: { some: callsWhere } }),
    },
    select: {
      id: true,
      name: true,
      contactPerson: true,
      phone: true,
      country: true,
      _count: { select: { calls: { where: callsWhere } } },
      calls: {
        where: callsWhere,
        orderBy: { calledAt: "desc" },
        take: 1,
        select: { calledAt: true, result: true, notes: true },
      },
    },
    take: 200,
  });

  return companies
    .map(({ calls, _count, ...company }) => ({ ...company, callCount: _count.calls, lastCall: calls[0] ?? null }))
    .sort((a, b) => (b.lastCall?.calledAt.getTime() ?? 0) - (a.lastCall?.calledAt.getTime() ?? 0));
}

export async function getCompanyWithHistory(viewer: Viewer, companyId: string) {
  const callsWhere = visibleCallsWhere(viewer);
  const company = await viewer.db.company.findFirst({
    where: { id: companyId, ...(isManager(viewer) ? {} : { calls: { some: callsWhere } }) },
    select: { id: true, name: true, contactPerson: true, phone: true, email: true, country: true, createdAt: true },
  });
  if (!company) return null;

  const calls = await viewer.db.call.findMany({
    where: { companyId, ...callsWhere },
    orderBy: { calledAt: "desc" },
    select: {
      id: true,
      calledAt: true,
      result: true,
      notes: true,
      otherProducts: true,
      followUpOn: true,
      followUpDoneAt: true,
      userId: true,
      products: { select: { product: { select: { id: true, name: true, color: true } } } },
      ...(isManager(viewer) ? { user: { select: { name: true } } } : {}),
    },
  });

  return {
    company,
    calls: calls.map(({ products, ...call }) => ({
      ...call,
      callerName: "user" in call ? (call.user as { name: string }).name : null,
      products: products.map((p) => p.product),
    })),
  };
}
