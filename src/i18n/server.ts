import "server-only";
import { cookies } from "next/headers";
import { splitDuration } from "@/lib/attendance";
import { DEFAULT_LOCALE, format, getDictionary, intlLocale, isLocale, type Locale } from "./dictionaries";

export const LOCALE_COOKIE = "locale";
export const THEME_COOKIE = "theme";
export type Theme = "light" | "dark";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getTheme(): Promise<Theme | null> {
  const value = (await cookies()).get(THEME_COOKIE)?.value;
  return value === "light" || value === "dark" ? value : null;
}

export async function getT() {
  return getDictionary(await getLocale());
}

export async function getFormatters(timeZone: string) {
  const locale = intlLocale(await getLocale());
  const date = new Intl.DateTimeFormat(locale, { timeZone, day: "numeric", month: "short", year: "numeric" });
  const dayMonth = new Intl.DateTimeFormat(locale, { timeZone, weekday: "short", day: "numeric", month: "short" });
  const time = new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit" });
  const dateTime = new Intl.DateTimeFormat(locale, {
    timeZone,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const longDate = new Intl.DateTimeFormat(locale, { timeZone, weekday: "long", day: "numeric", month: "long" });
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
  const signedPercent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" });
  const list = new Intl.ListFormat(locale, { style: "short", type: "conjunction" });
  const moneyFormats = new Map<string, Intl.NumberFormat>();
  const moneyFormat = (currency: string) => {
    if (!moneyFormats.has(currency)) {
      moneyFormats.set(currency, new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }));
    }
    return moneyFormats.get(currency)!;
  };
  return {
    money: (amount: number, currency: string) => moneyFormat(currency).format(amount),
    date: (d: Date) => date.format(d),
    dayMonth: (d: Date) => dayMonth.format(d),
    time: (d: Date) => time.format(d),
    dateTime: (d: Date) => dateTime.format(d),
    longDate: (d: Date) => longDate.format(d),
    number: (n: number) => number.format(n),
    percent: (n: number) => percent.format(n),
    signedPercent: (n: number) => signedPercent.format(n),
    list: (items: string[]) => list.format(items),
    duration: (ms: number, template: string) => {
      const { hours, minutes } = splitDuration(ms);
      return format(template, { h: number.format(hours), m: number.format(minutes) });
    },
  };
}

export type Formatters = Awaited<ReturnType<typeof getFormatters>>;
