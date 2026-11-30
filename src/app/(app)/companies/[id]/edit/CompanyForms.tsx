"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Building2, GitMerge, Search, Trash2 } from "lucide-react";
import { mergeCompany, removeCompany, saveCompany, type CompanyFormState } from "@/server/actions/companies";
import { findCompanies } from "@/server/actions/calls";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";
import { TextField } from "@/components/TextField";
import { SubmitButton } from "@/components/SubmitButton";
import { buttonStyles, fieldStyles, panelStyles } from "@/components/ui/styles";

type Company = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  country: string | null;
};

type Labels = { edit: Dictionary["companyEdit"]; call: Dictionary["call"] };

export function EditCompanyForm({ company, labels }: { company: Company; labels: Labels }) {
  const [state, action, pending] = useActionState(saveCompany.bind(null, company.id), undefined);
  const { edit, call } = labels;

  return (
    <form action={action} className={`${panelStyles} flex flex-col gap-4 p-4`}>
      <TextField label={call.company} name="name" defaultValue={company.name} required maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={call.contactPerson} name="contactPerson" defaultValue={company.contactPerson ?? ""} maxLength={120} />
        <TextField label={call.phone} name="phone" type="tel" dir="ltr" defaultValue={company.phone ?? ""} maxLength={40} />
        <TextField label={call.email} name="email" type="email" dir="ltr" defaultValue={company.email ?? ""} maxLength={200} />
        <TextField label={call.country} name="country" defaultValue={company.country ?? ""} maxLength={80} />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {edit.errors[state.error]}
        </p>
      )}
      <div className="flex gap-2">
        <SubmitButton pending={pending} label={edit.save} pendingLabel={edit.saving} />
        <Link href={`/companies/${company.id}`} className={buttonStyles.secondary}>
          {call.cancel}
        </Link>
      </div>
    </form>
  );
}

type Match = { id: string; name: string };

export function MergeCompanyForm({ company, labels }: { company: Company; labels: Labels }) {
  const { edit } = labels;
  const [text, setText] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [state, setState] = useState<CompanyFormState>(undefined);
  const [pending, startTransition] = useTransition();
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    if (text.trim().length < 2) return;
    const timer = setTimeout(async () => {
      const result = await findCompanies(text);
      if (id === requestId.current) setMatches(result.matches.filter((m) => m.id !== company.id));
    }, 250);
    return () => clearTimeout(timer);
  }, [text, company.id]);

  function merge(target: Match) {
    if (!window.confirm(format(edit.mergeConfirm, { name: target.name }))) return;
    startTransition(async () => setState(await mergeCompany(company.id, target.id)));
  }

  return (
    <section className={`${panelStyles} flex flex-col gap-3 p-4`}>
      <div>
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <GitMerge className="size-4 stroke-[1.6]" aria-hidden />
          {edit.mergeTitle}
        </h2>
        <p className="mt-0.5 text-sm text-ink-faint">{edit.mergeHint}</p>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-4 -translate-y-1/2 stroke-[1.6] text-ink-faint" aria-hidden />
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value.trim().length < 2) setMatches([]);
          }}
          placeholder={edit.mergeSearch}
          aria-label={edit.mergeSearch}
          className={`${fieldStyles} ps-8`}
        />
      </div>
      {matches.length > 0 && (
        <ul className="flex flex-col rounded-lg border border-line p-1">
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => merge(m)}
                className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-start text-sm hover:bg-surface-hover"
              >
                <Building2 className="size-4 stroke-[1.6] text-ink-faint" aria-hidden />
                <span className="flex-1" />
                                <span className="text-xs text-brand">{format(edit.mergeInto, { name: m.name })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {edit.errors[state.error]}
        </p>
      )}
    </section>
  );
}

export function DeleteCompanyForm({ company, callCount, labels }: { company: Company; callCount: number; labels: Labels }) {
  const { edit } = labels;
  const [state, setState] = useState<CompanyFormState>(undefined);
  const [pending, startTransition] = useTransition();

  function remove() {
    if (!window.confirm(format(edit.deleteConfirm, { name: company.name, count: callCount }))) return;
    startTransition(async () => setState(await removeCompany(company.id)));
  }

  return (
    <section className={`${panelStyles} flex flex-wrap items-center justify-between gap-3 p-4`}>
      <div>
        <h2 className="text-sm font-semibold">{edit.deleteTitle}</h2>
        <p className="mt-0.5 text-sm text-ink-faint">{edit.deleteHint}</p>
        {state?.error && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {edit.errors[state.error]}
          </p>
        )}
      </div>
      <button type="button" disabled={pending} onClick={remove} className={buttonStyles.danger}>
        <Trash2 aria-hidden />
        {edit.delete}
      </button>
    </section>
  );
}
