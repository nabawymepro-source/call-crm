const ARABIC_INDIC_DIGITS = /[٠-٩۰-۹]/g;
const MATCH_TAIL_LENGTH = 9;
export const MIN_PHONE_QUERY_DIGITS = 5;

export function phoneDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) & 0xf))
    .replace(/\D/g, "");
  return digits || null;
}

export function phoneSearchKey(query: string): string | null {
  const digits = phoneDigits(query);
  if (!digits || digits.length < MIN_PHONE_QUERY_DIGITS) return null;
  return digits.replace(/^0+/, "").slice(-MATCH_TAIL_LENGTH);
}
