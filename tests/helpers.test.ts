import { describe, expect, it } from "vitest";
import { normalizeCompanyName } from "@/lib/company-name";
import { dayRangeInZone, parseDateTimeInput, toDateTimeInput } from "@/lib/time";

describe("normalizeCompanyName", () => {
  it("treats Arabic spelling variants and legal words as the same name", () => {
    expect(normalizeCompanyName("شركة النيل للتصدير")).toBe(normalizeCompanyName("النيل  للتصدير"));
    expect(normalizeCompanyName("مؤسسة الأمل")).toBe(normalizeCompanyName("الامل"));
    expect(normalizeCompanyName("مزرعة الهدى")).toBe(normalizeCompanyName("مزرعه الهدي"));
  });

  it("ignores case, punctuation and company suffixes in English", () => {
    expect(normalizeCompanyName("Nile Export Co., Ltd.")).toBe("nile export");
  });
});

describe("time zone helpers", () => {
  it("round-trips a local date-time in Cairo", () => {
    const utc = parseDateTimeInput("2026-11-30T09:15", "Africa/Cairo");
    expect(utc?.toISOString()).toBe("2026-11-30T07:15:00.000Z");
    expect(toDateTimeInput(utc!, "Africa/Cairo")).toBe("2026-11-30T09:15");
  });

  it("finds the local day boundaries", () => {
    const { start, end } = dayRangeInZone(new Date("2026-11-30T23:30:00Z"), "Africa/Cairo");
    expect(start.toISOString()).toBe("2026-11-30T22:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-01T22:00:00.000Z");
  });
});
