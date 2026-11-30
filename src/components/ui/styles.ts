const buttonBase =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-100 disabled:opacity-50 [&_svg]:size-4 [&_svg]:stroke-[1.6]";

export const buttonStyles = {
  primary: `${buttonBase} bg-brand text-brand-ink hover:bg-brand-hover`,
  secondary: `${buttonBase} border border-line bg-surface text-ink-soft hover:bg-canvas`,
  ghost: `${buttonBase} text-ink-soft hover:bg-surface-hover hover:text-ink`,
  danger: `${buttonBase} border border-line bg-surface text-danger hover:bg-bad-soft`,
} as const;

export const smallButtonStyles = {
  secondary:
    "inline-flex h-6 items-center gap-1 rounded-md border border-line bg-surface px-2 text-xs font-medium text-ink-soft hover:bg-canvas [&_svg]:size-3.5",
  ghost: "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-ink-soft hover:bg-surface-hover [&_svg]:size-3.5",
} as const;

export const fieldStyles =
  "h-8 w-full rounded-lg border border-line bg-surface px-2 text-base outline-none transition-colors placeholder:text-ink-light focus:border-brand-line max-md:text-[16px]";

export const textAreaStyles =
  "w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-base leading-relaxed outline-none transition-colors placeholder:text-ink-light focus:border-brand-line max-md:text-[16px]";

export const labelStyles = "text-xs font-semibold text-ink-faint";

export const panelStyles = "rounded-lg border border-line bg-surface";

export const tableStyles = {
  wrap: "overflow-x-auto rounded-lg border border-line bg-surface",
  table: "w-full border-collapse text-sm",
  headRow: "h-8 border-b border-line",
  head: "px-2 text-start font-medium whitespace-nowrap text-ink-faint first:ps-3",
  row: "h-8 border-b border-divider last:border-b-0 transition-colors hover:bg-surface-hover",
  cell: "px-2 py-1 align-middle text-ink-soft first:ps-3 first:text-ink",
} as const;

export const sectionLabelStyles = "text-xs font-semibold text-ink-faint";
