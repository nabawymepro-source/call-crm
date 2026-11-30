import { normalizeCompanyName } from "@/lib/company-name";
import { phoneSearchKey } from "@/lib/phone";
import { isManager, type Viewer } from "../viewer";
import { ManagerOnlyError } from "./attendance";

export const CALL_LIST_PAGE_SIZE = 100;

export class AssignmentError extends Error {
  constructor(readonly code: "unknownPerson" | "noCompanies" | "noPeople") {
    super(code);
  }
}

const notCalledYet = { calls: { none: {} } };

const companySelect = {
  id: true,
  name: true,
  contactPerson: true,
  phone: true,
  country: true,
  createdAt: true,
  assignedAt: true,
} as const;

function searchWhere(q: string | undefined) {
  const text = q?.trim();
  if (!text) return {};
  const nameKey = normalizeCompanyName(text);
  const phoneKey = phoneSearchKey(text);
  return {
    OR: [
      ...(nameKey ? [{ normalizedName: { contains: nameKey } }] : []),
      ...(phoneKey ? [{ phoneDigits: { contains: phoneKey } }] : []),
    ],
  };
}

function skipFor(page: number) {
  return (Math.max(1, page) - 1) * CALL_LIST_PAGE_SIZE;
}

export async function myCallList(viewer: Viewer, q?: string, page = 1) {
  const where = { assignedToId: viewer.id, ...notCalledYet, ...searchWhere(q) };
  const [companies, total] = await Promise.all([
    viewer.db.company.findMany({
      where,
      select: companySelect,
      orderBy: [{ assignedAt: "asc" }, { name: "asc" }],
      skip: skipFor(page),
      take: CALL_LIST_PAGE_SIZE,
    }),
    viewer.db.company.count({ where }),
  ]);
  return { companies, total };
}

export async function myCallListCount(viewer: Viewer) {
  return viewer.db.company.count({ where: { assignedToId: viewer.id, ...notCalledYet } });
}

export type CallListFilter = "all" | "unassigned" | string;

export async function teamCallList(viewer: Viewer, filter: CallListFilter, q?: string, page = 1) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can see the whole call list");
  const assignment = filter === "all" ? {} : filter === "unassigned" ? { assignedToId: null } : { assignedToId: filter };

  const [companies, people, grouped, total] = await Promise.all([
    viewer.db.company.findMany({
      where: { ...notCalledYet, ...assignment, ...searchWhere(q) },
      select: { ...companySelect, assignedTo: { select: { id: true, name: true } } },
      orderBy: [{ createdAt: "desc" }, { name: "asc" }],
      skip: skipFor(page),
      take: CALL_LIST_PAGE_SIZE,
    }),
    viewer.db.user.findMany({ where: { active: true }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } }),
    viewer.db.company.groupBy({ by: ["assignedToId"], where: notCalledYet, _count: { _all: true } }),
    viewer.db.company.count({ where: { ...notCalledYet, ...assignment, ...searchWhere(q) } }),
  ]);

  const counts = new Map(grouped.map((g) => [g.assignedToId, g._count._all]));
  return {
    companies,
    total,
    unassigned: counts.get(null) ?? 0,
    people: people.map((p) => ({ ...p, pending: counts.get(p.id) ?? 0 })),
  };
}

async function activePeople(viewer: Viewer, userIds: string[]) {
  const people = await viewer.db.user.findMany({ where: { id: { in: userIds }, active: true }, select: { id: true } });
  if (people.length !== new Set(userIds).size) throw new AssignmentError("unknownPerson");
  return people.map((p) => p.id);
}

export async function assignCompanies(viewer: Viewer, companyIds: string[], userId: string | null) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can assign companies");
  if (companyIds.length === 0) throw new AssignmentError("noCompanies");
  if (userId) await activePeople(viewer, [userId]);
  const result = await viewer.db.company.updateMany({
    where: { id: { in: companyIds } },
    data: { assignedToId: userId, assignedAt: userId ? new Date() : null },
  });
  return result.count;
}

export async function distributeCompanies(viewer: Viewer, companyIds: string[], userIds: string[]) {
  if (!isManager(viewer)) throw new ManagerOnlyError("Only managers can assign companies");
  if (companyIds.length === 0) throw new AssignmentError("noCompanies");
  if (userIds.length === 0) throw new AssignmentError("noPeople");
  const people = await activePeople(viewer, userIds);

  const found = await viewer.db.company.findMany({ where: { id: { in: companyIds } }, select: { id: true }, orderBy: { name: "asc" } });
  const buckets = new Map<string, string[]>(people.map((id) => [id, []]));
  found.forEach((company, index) => buckets.get(people[index % people.length])!.push(company.id));

  const now = new Date();
  for (const [userId, ids] of buckets) {
    if (ids.length > 0) {
      await viewer.db.company.updateMany({ where: { id: { in: ids } }, data: { assignedToId: userId, assignedAt: now } });
    }
  }
  return found.length;
}
