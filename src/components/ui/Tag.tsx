import type { ReactNode } from "react";

export type TagColor = "gray" | "green" | "red" | "orange" | "blue";

const TONE: Record<TagColor, string> = {
  gray: "bg-idle-soft text-idle-ink ring-1 ring-inset ring-line",
  green: "bg-good-soft text-good-ink",
  red: "bg-bad-soft text-bad-ink",
  orange: "bg-warn-soft text-warn-ink",
  blue: "bg-brand-soft text-brand-soft-ink",
};

export function Tag({ color = "gray", children }: { color?: TagColor; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-5 max-w-full shrink-0 items-center gap-1 rounded px-1.5 text-sm leading-none whitespace-nowrap [&_svg]:size-3.5 ${TONE[color]}`}
    >
      {children}
    </span>
  );
}
