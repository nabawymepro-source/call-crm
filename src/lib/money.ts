export const CURRENCIES = ["USD", "EUR", "EGP", "SAR", "AED", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export function isCurrency(value: unknown): value is Currency {
  return CURRENCIES.includes(value as Currency);
}

export function toCents(amount: number | string | { toString(): string }) {
  return Math.round(Number(amount.toString()) * 100);
}

export function fromCents(cents: number) {
  return cents / 100;
}

export function parseAmount(value: string): number | null {
  const cleaned = value
    .trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/[,\s٬]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return amount > 0 && amount < 1e12 ? amount : null;
}
