type Tone = "default" | "good" | "bad" | "warn";

const TONE: Record<Tone, string> = {
  default: "text-ink",
  good: "text-good-ink",
  bad: "text-bad-ink",
  warn: "text-warn-ink",
};

export function StatTile({ label, value, tone = "default" }: { label: string; value: string; tone?: Tone }) {
  return (
    <div className="rounded-lg bg-surface-muted px-3 py-2.5">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className={`mt-0.5 text-2xl font-semibold tabular-nums ${TONE[tone]}`}>{value}</p>
    </div>
  );
}
