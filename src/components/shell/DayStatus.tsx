import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";

export function DayStatus({ since, t }: { since: string | null; t: Dictionary["attendance"] }) {
  return since ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-good-ink">
      <span className="size-2 rounded-full bg-good-ink" />
      {format(t.activeSince, { time: since })}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-faint">
      <span className="size-2 rounded-full bg-line-strong" />
      {t.notCheckedIn}
    </span>
  );
}
