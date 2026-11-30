"use client";

import Link from "next/link";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { Check, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import { CallResult } from "@/generated/prisma/enums";
import { saveCall, type SaveCallState } from "@/server/actions/calls";
import type { Dictionary } from "@/i18n/dictionaries";
import { SubmitButton } from "@/components/SubmitButton";
import { buttonStyles, fieldStyles, labelStyles, panelStyles, textAreaStyles } from "@/components/ui/styles";
import { CompanyPicker, type CompanyOption } from "./CompanyPicker";

export type CallFormInitial = {
  company: CompanyOption | null;
  calledAt: string;
  result: CallResult | null;
  notes: string;
  productIds: string[];
  otherProducts: string;
  followUpOn: string;
};

type Product = { id: string; name: string; color: string };

type Props = {
  callId: string | null;
  t: Dictionary["call"];
  results: Dictionary["results"];
  products: Product[];
  initial: CallFormInitial;
  initialCompanyText?: string;
  returnTo: string;
  cancelHref: string;
};

const MAIN_RESULTS = [
  { value: CallResult.INTERESTED, icon: ThumbsUp, tone: "has-checked:border-good-ink/40 has-checked:bg-good-soft has-checked:text-good-ink" },
  { value: CallResult.NOT_INTERESTED, icon: ThumbsDown, tone: "has-checked:border-bad-ink/40 has-checked:bg-bad-soft has-checked:text-bad-ink" },
] as const;

const EXTRA_RESULTS = [CallResult.NO_ANSWER, CallResult.CALL_BACK] as const;

function nextDay(dateTime: string) {
  const date = new Date(`${dateTime.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function CallForm({ callId, t, results, products, initial, initialCompanyText, returnTo, cancelHref }: Props) {
  const [state, formAction] = useActionState<SaveCallState, FormData>(saveCall.bind(null, callId), undefined);
  const [pending, startTransition] = useTransition();
  const [contact, setContact] = useState({
    contactPerson: initial.company?.contactPerson ?? "",
    phone: initial.company?.phone ?? "",
    email: initial.company?.email ?? "",
    country: initial.company?.country ?? "",
  });
  const [calledAt, setCalledAt] = useState(initial.calledAt);
  const [followUpOn, setFollowUpOn] = useState(initial.followUpOn);
  const [showOther, setShowOther] = useState(initial.otherProducts !== "");

  function onCompanySelect(company: CompanyOption | null) {
    setContact({
      contactPerson: company?.contactPerson ?? "",
      phone: company?.phone ?? "",
      email: company?.email ?? "",
      country: company?.country ?? "",
    });
  }

  function onResultChange(result: CallResult) {
    if (result === CallResult.CALL_BACK && !followUpOn) setFollowUpOn(nextDay(calledAt));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  const contactField = (key: keyof typeof contact, label: string, extra: Record<string, unknown> = {}) => (
    <label className="flex flex-col gap-1.5">
      <span className={labelStyles}>{label}</span>
      <input
        name={key}
        value={contact[key]}
        onChange={(e) => setContact((c) => ({ ...c, [key]: e.target.value }))}
        className={fieldStyles}
        {...extra}
      />
    </label>
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="returnTo" value={returnTo} />

      <section className={`${panelStyles} flex flex-col gap-4 p-4`}>
        <CompanyPicker t={t} initial={initial.company} initialText={initialCompanyText} onSelect={onCompanySelect} />
        <details className="group" open={Boolean(initial.company?.phone || initial.company?.contactPerson)}>
          <summary className="cursor-pointer list-none text-sm text-ink-soft marker:content-none hover:text-ink [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1">
              <Plus className="size-4 group-open:rotate-45 transition-transform" aria-hidden />
              {t.contact}
            </span>
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {contactField("contactPerson", t.contactPerson, { maxLength: 120 })}
            {contactField("phone", t.phone, { type: "tel", dir: "ltr", maxLength: 40 })}
            {contactField("email", t.email, { type: "email", dir: "ltr", maxLength: 200 })}
            {contactField("country", t.country, { maxLength: 80 })}
          </div>
        </details>
      </section>

      <section className={`${panelStyles} flex flex-col gap-4 p-4 sm:p-5`}>
        <fieldset className="flex flex-col gap-2">
          <legend className={`${labelStyles} mb-1.5`}>{t.result}</legend>
          <div className="grid grid-cols-2 gap-3">
            {MAIN_RESULTS.map(({ value, icon: Icon, tone }) => (
              <label
                key={value}
                className={`flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface text-sm font-medium text-ink-soft transition-colors hover:bg-surface-hover has-focus-visible:border-brand-line ${tone}`}
              >
                <input
                  type="radio"
                  name="result"
                  value={value}
                  defaultChecked={initial.result === value}
                  onChange={() => onResultChange(value)}
                  className="sr-only"
                />
                <Icon className="size-4 stroke-[1.6]" aria-hidden />
                {results[value]}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-faint">{t.otherOutcomes}</span>
            {EXTRA_RESULTS.map((value) => (
              <label
                key={value}
                className="flex h-7 cursor-pointer items-center rounded-md border border-line px-2 text-sm text-ink-soft transition-colors hover:bg-surface-hover has-checked:border-warn-ink/40 has-checked:bg-warn-soft has-checked:text-warn-ink"
              >
                <input
                  type="radio"
                  name="result"
                  value={value}
                  defaultChecked={initial.result === value}
                  onChange={() => onResultChange(value)}
                  className="sr-only"
                />
                {results[value]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className={`${labelStyles} mb-1.5`}>{t.products}</legend>
          <div className="flex flex-wrap gap-2">
            {products.map((product) => (
              <label
                key={product.id}
                className="group flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-line px-2 text-sm text-ink-soft transition-colors hover:bg-surface-hover has-checked:border-brand-line has-checked:bg-brand-soft has-checked:text-brand-soft-ink"
              >
                <input
                  type="checkbox"
                  name="productIds"
                  value={product.id}
                  defaultChecked={initial.productIds.includes(product.id)}
                  className="sr-only"
                />
                <span className="size-2.5 rounded-full group-has-checked:hidden" style={{ backgroundColor: product.color }} />
                <Check className="hidden size-3.5 group-has-checked:block" aria-hidden />
                {product.name}
              </label>
            ))}
            <button
              type="button"
              onClick={() => setShowOther((v) => !v)}
              aria-pressed={showOther}
              className={`flex h-7 items-center gap-1.5 rounded-md border border-dashed px-2 text-sm ${
                showOther ? "border-brand-line bg-brand-soft text-brand-soft-ink" : "border-line-strong text-ink-faint"
              }`}
            >
              <Plus className="size-3.5" aria-hidden />
              {t.otherProducts}
            </button>
          </div>
          {showOther && (
            <input
              name="otherProducts"
              defaultValue={initial.otherProducts}
              placeholder={t.otherProductsPlaceholder}
              maxLength={300}
              className={fieldStyles}
            />
          )}
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className={labelStyles}>{t.notes}</span>
          <textarea
            name="notes"
            defaultValue={initial.notes}
            rows={4}
            maxLength={5000}
            placeholder={t.notesHint}
            className={`${textAreaStyles} resize-y`}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className={labelStyles}>{t.calledAt}</span>
            <input
              type="datetime-local"
              name="calledAt"
              value={calledAt}
              onChange={(e) => setCalledAt(e.target.value)}
              className={fieldStyles}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={labelStyles}>{t.followUpOn}</span>
            <input
              type="date"
              name="followUpOn"
              value={followUpOn}
              onChange={(e) => setFollowUpOn(e.target.value)}
              className={fieldStyles}
            />
            <span className="text-xs text-ink-faint">{t.followUpHint}</span>
          </label>
        </div>
      </section>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad-ink">
          {t.errors[state.error]}
        </p>
      )}

      <div className="sticky bottom-14 z-10 -mx-4 flex gap-2 border-t border-line bg-surface px-4 py-3 md:-bottom-5 md:mx-0 md:px-0">
        <SubmitButton pending={pending} label={t.save} pendingLabel={t.saving} />
        <Link href={cancelHref} className={buttonStyles.secondary}>
          {t.cancel}
        </Link>
      </div>
    </form>
  );
}
