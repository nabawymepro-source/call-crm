"use client";

import Link from "next/link";
import { useActionState } from "react";
import { DealStatus } from "@/generated/prisma/enums";
import { saveDeal } from "@/server/actions/deals";
import type { Dictionary } from "@/i18n/dictionaries";
import { CURRENCIES } from "@/lib/money";
import { TextField } from "@/components/TextField";
import { SubmitButton } from "@/components/SubmitButton";
import { buttonStyles, fieldStyles, labelStyles, panelStyles, textAreaStyles } from "@/components/ui/styles";

type Person = { id: string; name: string };

type Props = {
  dealId: string | null;
  companyId: string;
  callId: string | null;
  initial: { title: string; totalAmount: string; currency: string; status: DealStatus; notes: string; ownerId: string };
  people: Person[] | null;
  cancelHref: string;
  labels: Dictionary["deals"];
};

const STATUSES = [DealStatus.ACTIVE, DealStatus.COMPLETED, DealStatus.CANCELLED];

export function DealForm({ dealId, companyId, callId, initial, people, cancelHref, labels }: Props) {
  const [state, action, pending] = useActionState(saveDeal.bind(null, dealId), undefined);

  return (
    <form action={action} className={`${panelStyles} flex flex-col gap-4 p-4`}>
      <input type="hidden" name="companyId" value={companyId} />
      {callId && <input type="hidden" name="callId" value={callId} />}
      <TextField label={labels.dealTitle} name="title" defaultValue={initial.title} placeholder={labels.titleHint} required maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <TextField
          label={labels.total}
          name="totalAmount"
          defaultValue={initial.totalAmount}
          inputMode="decimal"
          dir="ltr"
          required
          maxLength={40}
        />
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{labels.currency}</span>
          <select name="currency" defaultValue={initial.currency} className={fieldStyles}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {dealId && (
          <label className="flex flex-col gap-1">
            <span className={labelStyles}>{labels.statusLabel}</span>
            <select name="status" defaultValue={initial.status} className={fieldStyles}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {labels.status[s]}
                </option>
              ))}
            </select>
          </label>
        )}
        {people && (
          <label className="flex flex-col gap-1">
            <span className={labelStyles}>{labels.owner}</span>
            <select name="ownerId" defaultValue={initial.ownerId} className={fieldStyles}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelStyles}>{labels.notes}</span>
        <textarea name="notes" defaultValue={initial.notes} rows={3} maxLength={5000} className={textAreaStyles} />
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {labels.errors[state.error]}
        </p>
      )}
      <div className="flex gap-2">
        <SubmitButton
          pending={pending}
          label={dealId ? labels.save : labels.create}
          pendingLabel={dealId ? labels.saving : labels.creating}
        />
        <Link href={cancelHref} className={buttonStyles.secondary}>
          {labels.cancel}
        </Link>
      </div>
    </form>
  );
}
