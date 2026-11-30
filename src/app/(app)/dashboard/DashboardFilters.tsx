"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { LoaderCircle, X } from "lucide-react";
import { fieldStyles, smallButtonStyles } from "@/components/ui/styles";

type Option = { value: string; label: string };

type Props = {
  presets: { label: string; from: string; to: string }[];
  staff: Option[];
  products: Option[];
  results: Option[];
  labels: { from: string; to: string; allStaff: string; allProducts: string; allResults: string; reset: string };
  today: string;
};

const selectStyles = `${fieldStyles} w-auto max-w-44 pe-7`;

export function DashboardFilters({ presets, staff, products, results, labels, today }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const from = params.get("from") ?? today;
  const to = params.get("to") ?? from;

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  const hasFilters = ["userId", "productId", "result"].some((k) => params.get(k)) || from !== today || to !== today;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        {presets.map((preset) => {
          const active = preset.from === from && preset.to === to;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => update({ from: preset.from, to: preset.to })}
              className={`h-7 rounded-md px-2 text-sm transition-colors ${
                active ? "bg-surface-hover font-medium text-ink" : "text-ink-soft hover:bg-surface-hover"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        {pending && <LoaderCircle className="ms-1 size-4 animate-spin text-ink-faint" aria-hidden />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-sm text-ink-faint">
          {labels.from}
          <input
            type="date"
            value={from}
            max={today}
            onChange={(e) => e.target.value && update({ from: e.target.value })}
            className={`${fieldStyles} w-auto`}
          />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-ink-faint">
          {labels.to}
          <input
            type="date"
            value={to}
            max={today}
            onChange={(e) => e.target.value && update({ to: e.target.value })}
            className={`${fieldStyles} w-auto`}
          />
        </label>
        <select
          value={params.get("userId") ?? ""}
          onChange={(e) => update({ userId: e.target.value || null })}
          aria-label={labels.allStaff}
          className={selectStyles}
        >
          <option value="">{labels.allStaff}</option>
          {staff.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={params.get("productId") ?? ""}
          onChange={(e) => update({ productId: e.target.value || null })}
          aria-label={labels.allProducts}
          className={selectStyles}
        >
          <option value="">{labels.allProducts}</option>
          {products.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={params.get("result") ?? ""}
          onChange={(e) => update({ result: e.target.value || null })}
          aria-label={labels.allResults}
          className={selectStyles}
        >
          <option value="">{labels.allResults}</option>
          {results.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <Link href={pathname} replace scroll={false} className={smallButtonStyles.ghost}>
            <X aria-hidden />
            {labels.reset}
          </Link>
        )}
      </div>
    </div>
  );
}
