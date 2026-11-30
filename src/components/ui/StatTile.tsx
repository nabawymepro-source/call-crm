type Tone = "default" | "good" | "bad" | "warn";

const TONE: Record<Tone, string> = {
  default: "text-ink",
  good: "text-good-ink",
  bad: "text-bad-ink",
  warn: "text-warn-ink",
};

export function StatTile({ label, value, tone = "default" }: { label: string; value: string; tone?: Tone }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2.5">
      <p className="text-xs font-semibold text-ink-faint">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${TONE[tone]}`}>{value}</p>
    </div>
  );
}
