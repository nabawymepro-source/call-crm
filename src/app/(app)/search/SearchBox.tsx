"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoaderCircle, Search } from "lucide-react";
import { fieldStyles } from "@/components/ui/styles";

const DEBOUNCE_MS = 300;

export function SearchBox({ initial, placeholder, searchingLabel }: { initial: string; placeholder: string; searchingLabel: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const lastPushed = useRef(initial);

  useEffect(() => {
    const query = value.trim();
    if (query === lastPushed.current) return;
    const timer = setTimeout(() => {
      lastPushed.current = query;
      const url = query ? `${pathname}?q=${encodeURIComponent(query)}` : pathname;
      startTransition(() => router.replace(url, { scroll: false }));
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, pathname, router]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-faint" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        autoFocus
        autoComplete="off"
        aria-label={placeholder}
        className={`${fieldStyles} py-3.5 ps-11 pe-11 text-lg`}
      />
      {pending && (
        <LoaderCircle
          className="absolute end-3.5 top-1/2 size-5 -translate-y-1/2 animate-spin text-ink-faint"
          aria-label={searchingLabel}
        />
      )}
    </div>
  );
}
