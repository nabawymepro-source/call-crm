export function ProductTag({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex h-5 items-center gap-1.5 rounded bg-idle-soft px-1.5 text-sm text-ink-soft ring-1 ring-inset ring-line">
      <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}
