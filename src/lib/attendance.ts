export type Span = { start: Date; end: Date };

export function overlapMs(span: Span, rangeStart: Date, rangeEnd: Date) {
  const start = Math.max(span.start.getTime(), rangeStart.getTime());
  const end = Math.min(span.end.getTime(), rangeEnd.getTime());
  return Math.max(0, end - start);
}

export function totalActiveMs(spans: Span[], rangeStart: Date, rangeEnd: Date) {
  const clipped = spans
    .map((s) => ({
      start: Math.max(s.start.getTime(), rangeStart.getTime()),
      end: Math.min(s.end.getTime(), rangeEnd.getTime()),
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);

  let total = 0;
  let cursor = -Infinity;
  for (const span of clipped) {
    const start = Math.max(span.start, cursor);
    if (span.end > start) total += span.end - start;
    cursor = Math.max(cursor, span.end);
  }
  return total;
}

export function splitDuration(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}
