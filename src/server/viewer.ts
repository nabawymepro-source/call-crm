import { Role } from "@/generated/prisma/enums";
import type { TenantDb } from "./tenant-db";

export type Viewer = {
  id: string;
  role: Role;
  timeZone: string;
  db: TenantDb;
};

export function isManager(viewer: Pick<Viewer, "role">) {
  return viewer.role === Role.MANAGER;
}

export function visibleCallsWhere(viewer: Viewer) {
  return isManager(viewer) ? {} : { userId: viewer.id };
}
