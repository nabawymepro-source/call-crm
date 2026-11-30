import type { Viewer } from "../viewer";

export function listProducts(viewer: Viewer, { includeInactive = false } = {}) {
  return viewer.db.product.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, color: true, active: true },
  });
}
