"use server";

import { requireUser } from "../session";
import { searchBeforeCall } from "../data/search";

const COMMAND_RESULT_LIMIT = 6;

export async function commandSearch(query: string) {
  const user = await requireUser();
  const text = String(query).trim().slice(0, 100);
  if (!text) return [];
  const found = await searchBeforeCall(user.viewer, text);
  return found.results.slice(0, COMMAND_RESULT_LIMIT).map((r) => ({
    id: r.id,
    name: r.name,
    called: r.called,
    canOpen: found.kind === "manager" || r.calledByMe,
  }));
}
