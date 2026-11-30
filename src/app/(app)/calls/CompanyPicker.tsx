"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, Plus, TriangleAlert, X } from "lucide-react";
import { findCompanies } from "@/server/actions/calls";
import type { Dictionary } from "@/i18n/dictionaries";
import { fieldStyles, labelStyles } from "@/components/ui/styles";

export type CompanyOption = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  country: string | null;
};

type Suggestions = { matches: CompanyOption[]; exact: { id: string; name: string } | null };

type Props = {
  t: Dictionary["call"];
  initial: CompanyOption | null;
  initialText?: string;
  onSelect: (company: CompanyOption | null) => void;
};

const EMPTY: Suggestions = { matches: [], exact: null };

export function CompanyPicker({ t, initial, initialText = "", onSelect }: Props) {
  const [selected, setSelected] = useState<CompanyOption | null>(initial);
  const [text, setText] = useState(initialText);
  const [suggestions, setSuggestions] = useState<Suggestions>(EMPTY);
  const [open, setOpen] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    if (selected || text.trim().length < 2) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      const result = await findCompanies(text);
      if (id === requestId.current) setSuggestions(result);
    }, 250);
    return () => clearTimeout(timer);
  }, [text, selected]);

  function choose(company: CompanyOption) {
    setSelected(company);
    setOpen(false);
    onSelect(company);
  }

  function clear() {
    setSelected(null);
    setText("");
    setSuggestions(EMPTY);
    onSelect(null);
  }

  if (selected) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className={labelStyles}>{t.company}</span>
        <div className="flex items-center gap-3 rounded-lg border border-line-strong bg-surface-muted px-3 py-2.5">
          <Building2 className="size-4 text-ink-soft" aria-hidden />
          <span className="flex-1 font-medium">{selected.name}</span>
          <button type="button" onClick={clear} className="flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
            <X className="size-4" aria-hidden />
            {t.changeCompany}
          </button>
        </div>
        <input type="hidden" name="companyId" value={selected.id} />
        <input type="hidden" name="companyName" value="" />
      </div>
    );
  }

  const hasText = text.trim().length >= 2;
  const showWarning = hasText && suggestions.matches.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="companyName" className={labelStyles}>
        {t.company}
      </label>
      <div className="relative">
        <input
          id="companyName"
          name="companyName"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            if (e.target.value.trim().length < 2) setSuggestions(EMPTY);
          }}
          onFocus={() => setOpen(true)}
          placeholder={t.companyPlaceholder}
          autoComplete="off"
          maxLength={200}
          className={fieldStyles}
        />
        <input type="hidden" name="companyId" value="" />
        {open && hasText && suggestions.matches.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
            {suggestions.matches.map((company) => (
              <li key={company.id}>
                <button
                  type="button"
                  onClick={() => choose(company)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start hover:bg-surface-muted"
                >
                  <span>
                    <span className="block font-medium">{company.name}</span>
                    {company.phone && (
                      <span className="block text-xs text-ink-faint" dir="ltr">
                        {company.phone}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs font-medium text-brand">{t.pickExisting}</span>
                </button>
              </li>
            ))}
            <li className="flex items-center gap-2 border-t border-line px-3 py-2 text-xs text-ink-soft">
              <Plus className="size-3.5" aria-hidden />
              {t.newCompany}: {text}
            </li>
          </ul>
        )}
      </div>
      {showWarning && (
        <p className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn-ink" role="status">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {suggestions.exact ? t.exactFound.replace("{name}", suggestions.exact.name) : t.similarFound}
        </p>
      )}
    </div>
  );
}
