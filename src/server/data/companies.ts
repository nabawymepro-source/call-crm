import { normalizeCompanyName } from "@/lib/company-name";
import { phoneDigits, phoneSearchKey } from "@/lib/phone";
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

async function userNames(viewer: Viewer, ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map<string, string>();
  const users = await viewer.db.user.findMany({ where: { id: { in: unique } }, select: { id: true, name: true } });
  return new Map(users.map((u) => [u.id, u.name]));
}

export async function getCompanyWithHistory(viewer: Viewer, companyId: string) {
  const callsWhere = visibleCallsWhere(viewer);
  const company = await viewer.db.company.findFirst({
    where: { id: companyId, ...(isManager(viewer) ? {} : { calls: { some: callsWhere } }) },
    select: { id: true, name: true, contactPerson: true, phone: true, email: true, country: true, createdAt: true, createdById: true },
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
      editedAt: true,
      editedById: true,
      products: { select: { product: { select: { id: true, name: true, color: true } } } },
      ...(isManager(viewer) ? { user: { select: { name: true } } } : {}),
    },
  });

  const names = isManager(viewer) ? await userNames(viewer, [company.createdById, ...calls.map((c) => c.editedById)]) : new Map();
  const { createdById, ...companyFields } = company;

  return {
    company: { ...companyFields, addedBy: createdById ? (names.get(createdById) ?? null) : null },
    calls: calls.map(({ products, editedById, ...call }) => ({
      ...call,
      callerName: "user" in call ? (call.user as { name: string }).name : null,
      editedByName: editedById ? (names.get(editedById) ?? null) : null,
      products: products.map((p) => p.product),
    })),
  };
}

export class CompanyActionError extends Error {
  constructor(readonly code: "notFound" | "sameCompany" | "managerOnly" | "nameRequired") {
    super(code);
  }
}

export type CompanyDetails = {
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  country: string | null;
};

async function findVisibleCompany(viewer: Viewer, companyId: string) {
  return viewer.db.company.findFirst({
    where: { id: companyId, ...(isManager(viewer) ? {} : { calls: { some: visibleCallsWhere(viewer) } }) },
    select: { id: true, name: true, contactPerson: true, phone: true, email: true, country: true },
  });
}

export async function getCompanyForEdit(viewer: Viewer, companyId: string) {
  return findVisibleCompany(viewer, companyId);
}

export async function updateCompany(viewer: Viewer, companyId: string, details: CompanyDetails) {
  const company = await findVisibleCompany(viewer, companyId);
  if (!company) throw new CompanyActionError("notFound");
  const name = details.name.trim();
  if (!name) throw new CompanyActionError("nameRequired");
  await viewer.db.company.update({
    where: { id: companyId },
    data: {
      name,
      normalizedName: normalizeCompanyName(name),
      contactPerson: details.contactPerson,
      phone: details.phone,
      phoneDigits: phoneDigits(details.phone),
      email: details.email,
      country: details.country,
    },
  });
}

function requireManagerFor(viewer: Viewer) {
  if (!isManager(viewer)) throw new CompanyActionError("managerOnly");
}

export async function mergeCompanies(viewer: Viewer, sourceId: string, targetId: string) {
  requireManagerFor(viewer);
  if (sourceId === targetId) throw new CompanyActionError("sameCompany");
  const [source, target] = await Promise.all([findVisibleCompany(viewer, sourceId), findVisibleCompany(viewer, targetId)]);
  if (!source || !target) throw new CompanyActionError("notFound");

  await viewer.db.call.updateMany({ where: { companyId: sourceId }, data: { companyId: targetId } });
  const fill = (field: "contactPerson" | "phone" | "email" | "country") =>
    target[field] ? {} : source[field] ? { [field]: source[field] } : {};
  const filled = { ...fill("contactPerson"), ...fill("phone"), ...fill("email"), ...fill("country") };
  if (Object.keys(filled).length > 0) {
    await viewer.db.company.update({
      where: { id: targetId },
      data: { ...filled, ...("phone" in filled ? { phoneDigits: phoneDigits(filled.phone as string) } : {}) },
    });
  }
  await viewer.db.company.delete({ where: { id: sourceId } });
  return { targetId };
}

export async function deleteCompany(viewer: Viewer, companyId: string) {
  requireManagerFor(viewer);
  const company = await findVisibleCompany(viewer, companyId);
  if (!company) throw new CompanyActionError("notFound");
  const calls = await viewer.db.call.findMany({ where: { companyId }, select: { id: true } });
  const callIds = calls.map((c) => c.id);
  await viewer.db.callProduct.deleteMany({ where: { callId: { in: callIds } } });
  await viewer.db.call.deleteMany({ where: { companyId } });
  await viewer.db.company.delete({ where: { id: companyId } });
}
