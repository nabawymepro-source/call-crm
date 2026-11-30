export const buttonStyles = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-60",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-60",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-bad-ink transition-colors hover:bg-bad-soft disabled:opacity-60",
} as const;

export const fieldStyles =
  "w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base outline-none transition-colors placeholder:text-ink-faint focus:border-brand focus:ring-4 focus:ring-ring";

export const labelStyles = "text-sm font-medium text-ink-soft";

export const panelStyles = "rounded-xl border border-line bg-surface";
