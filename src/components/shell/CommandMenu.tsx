"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CornerDownLeft, Plus, Search } from "lucide-react";
import { commandSearch } from "@/server/actions/search";
import { navItems, type NavLabels } from "./NavLinks";

const OPEN_EVENT = "open-command-menu";
const DEBOUNCE_MS = 200;

type CompanyHit = Awaited<ReturnType<typeof commandSearch>>[number];
type Command = { id: string; section: string; label: string; hint?: string; icon: typeof Search; href: string };

export type CommandLabels = {
  placeholder: string;
  companies: string;
  create: string;
  goTo: string;
  searchFor: string;
  called: string;
  notCalled: string;
};

function isMac() {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
}

export function CommandMenuButton({ label }: { label: string }) {
  const [mac, setMac] = useState(true);
  useEffect(() => setMac(isMac()), []);
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 text-sm text-ink-soft hover:bg-canvas"
      aria-label={label}
    >
      <Search className="size-4 stroke-[1.6]" aria-hidden />
      <kbd dir="ltr" className="font-sans text-xs text-ink-light">{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}

export function CommandMenuSidebarItem({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-sm text-ink-soft hover:bg-surface-hover"
    >
      <Search className="size-4 stroke-[1.6]" aria-hidden />
      <span className="flex-1 text-start">{label}</span>
      <kbd dir="ltr" className="font-sans text-xs text-ink-light">⌘K</kbd>
    </button>
  );
}

export function CommandMenu({ labels, nav, isManager }: { labels: CommandLabels; nav: NavLabels; isManager: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<CompanyHit[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setCompanies([]);
    setActive(0);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const text = query.trim();
    const id = ++requestId.current;
    if (text.length < 2) return;
    const timer = setTimeout(async () => {
      const hits = await commandSearch(text);
      if (id === requestId.current) setCompanies(hits);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const commands = useMemo<Command[]>(() => {
    const text = query.trim();
    const matches = (label: string) => !text || label.toLowerCase().includes(text.toLowerCase());
    const companyCommands: Command[] =
      text.length >= 2
        ? companies.map((c) => ({
            id: `company-${c.id}`,
            section: labels.companies,
            label: c.name,
            hint: c.called ? labels.called : labels.notCalled,
            icon: Building2,
            href: c.canOpen ? `/companies/${c.id}` : `/calls/new?companyId=${c.id}`,
          }))
        : [];
    const searchCommand: Command[] =
      text.length >= 2
        ? [{ id: "search", section: labels.companies, label: labels.searchFor.replace("{query}", text), icon: Search, href: `/search?q=${encodeURIComponent(text)}` }]
        : [];
    const create: Command[] = [{ id: "new-call", section: labels.create, label: nav.logCall, icon: Plus, href: "/calls/new" }].filter((c) =>
      matches(c.label),
    );
    const { main, manage } = navItems(nav, isManager);
    const goTo: Command[] = [...main, ...manage]
      .filter((item) => matches(item.label))
      .map((item) => ({ id: `go-${item.href}`, section: labels.goTo, label: item.label, icon: item.icon, href: item.href }));
    return [...companyCommands, ...searchCommand, ...create, ...goTo];
  }, [query, companies, labels, nav, isManager]);

  const run = useCallback(
    (command: Command | undefined) => {
      if (!command) return;
      close();
      router.push(command.href);
    },
    [close, router],
  );

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") close();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, commands.length - 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    }
    if (e.key === "Enter") {
      e.preventDefault();
      run(commands[active]);
    }
  }

  if (!open) return null;

  let lastSection = "";
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={close} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        onKeyDown={onKeyDown}
        className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-surface md:inset-y-2 md:start-auto md:end-2 md:w-[400px] md:rounded-lg md:border md:border-line md:shadow-strong"
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
          <Search className="size-4 stroke-[1.6] text-ink-faint" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              if (e.target.value.trim().length < 2) setCompanies([]);
            }}
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
            className="h-8 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-light max-md:text-[16px]"
          />
          <kbd className="rounded border border-line px-1 text-xs text-ink-light">Esc</kbd>
        </div>
        <ul className="flex-1 overflow-y-auto p-2" role="listbox">
          {commands.map((command, index) => {
            const Icon = command.icon;
            const header = command.section !== lastSection ? command.section : null;
            lastSection = command.section;
            return (
              <li key={command.id}>
                {header && <p className="px-2 pt-3 pb-1 text-xs font-semibold text-ink-faint first:pt-1">{header}</p>}
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => run(command)}
                  className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-start text-sm ${
                    index === active ? "bg-surface-hover text-ink" : "text-ink-soft"
                  }`}
                >
                  <Icon className="size-4 shrink-0 stroke-[1.6]" aria-hidden />
                  <span className="flex-1 truncate">{command.label}</span>
                  {command.hint && <span className="text-xs text-ink-faint">{command.hint}</span>}
                  {index === active && <CornerDownLeft className="size-3.5 text-ink-light" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

