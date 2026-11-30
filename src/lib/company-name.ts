const ARABIC_DIACRITICS = /[ً-ٰٟـ]/g;
const LEGAL_WORDS = new Set([
  "شركه",
  "موسسه",
  "مجموعه",
  "company",
  "co",
  "corp",
  "inc",
  "ltd",
  "llc",
  "group",
  "the",
]);

export function normalizeCompanyName(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((word) => word && !LEGAL_WORDS.has(word))
    .join(" ")
    .trim();
}
