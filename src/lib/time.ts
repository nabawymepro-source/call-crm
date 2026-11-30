type DateParts = { year: number; month: number; day: number; hour: number; minute: number };

function partsInZone(instant: Date, timeZone: string): DateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

function offsetMs(instant: Date, timeZone: string) {
  const p = partsInZone(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const truncated = Math.floor(instant.getTime() / 60000) * 60000;
  return asUtc - truncated;
}

export function zonedToUtc(parts: DateParts, timeZone: string): Date {
  const guess = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  const first = guess - offsetMs(new Date(guess), timeZone);
  return new Date(guess - offsetMs(new Date(first), timeZone));
}

export function startOfDayInZone(instant: Date, timeZone: string): Date {
  const p = partsInZone(instant, timeZone);
  return zonedToUtc({ ...p, hour: 0, minute: 0 }, timeZone);
}

export function dayRangeInZone(instant: Date, timeZone: string) {
  const start = startOfDayInZone(instant, timeZone);
  const end = startOfDayInZone(new Date(start.getTime() + 36 * 60 * 60 * 1000), timeZone);
  return { start, end };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateTimeInput(instant: Date, timeZone: string) {
  const p = partsInZone(instant, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

export function toDateInput(instant: Date, timeZone: string) {
  return toDateTimeInput(instant, timeZone).slice(0, 10);
}

export function parseDateTimeInput(value: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  if (!match) return null;
  const [, y, m, d, h = "0", min = "0"] = match;
  return zonedToUtc({ year: +y, month: +m, day: +d, hour: +h, minute: +min }, timeZone);
}
