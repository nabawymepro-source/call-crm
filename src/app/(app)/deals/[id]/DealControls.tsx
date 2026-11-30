"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { Check, Trash2, Undo2 } from "lucide-react";
import { ContainerStatus } from "@/generated/prisma/enums";
import {
  removeContainer,
  removePayment,
  saveContainer,
  savePayment,
  togglePaymentPaid,
} from "@/server/actions/deals";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";
import { fieldStyles, labelStyles, smallButtonStyles } from "@/components/ui/styles";
import { SubmitButton } from "@/components/SubmitButton";

type Labels = Dictionary["deals"];

const CONTAINER_STATUSES = [
  ContainerStatus.PREPARING_DOCS,
  ContainerStatus.DOCS_READY,
  ContainerStatus.SHIPPED,
  ContainerStatus.ARRIVED,
  ContainerStatus.DELIVERED,
];

function useResetOnSuccess(ok: number | undefined) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (ok) form.current?.reset();
  }, [ok]);
  return form;
}

function ErrorLine({ error, labels }: { error?: keyof Labels["errors"]; labels: Labels }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {labels.errors[error]}
    </p>
  );
}

export function AddPaymentForm({ dealId, today, labels }: { dealId: string; today: string; labels: Labels }) {
  const [state, action, pending] = useActionState(savePayment.bind(null, dealId), undefined);
  const form = useResetOnSuccess(state?.ok);
  const p = labels.payments;

  return (
    <form ref={form} action={action} className="flex flex-col gap-3 border-t border-line p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr]">
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{p.amount}</span>
          <input name="amount" inputMode="decimal" dir="ltr" required maxLength={40} className={fieldStyles} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{p.dueOn}</span>
          <input name="dueOn" type="date" defaultValue={today} required className={fieldStyles} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{p.notes}</span>
          <input name="notes" maxLength={500} className={fieldStyles} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pending={pending} label={p.add} pendingLabel={p.adding} />
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" name="paid" className="size-4 accent-[var(--color-brand)]" />
          {p.alreadyPaid}
        </label>
      </div>
      <ErrorLine error={state?.error} labels={labels} />
    </form>
  );
}

export function PaymentButtons({ paymentId, paid, labels }: { paymentId: string; paid: boolean; labels: Labels }) {
  const [pending, startTransition] = useTransition();
  const p = labels.payments;

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => togglePaymentPaid(paymentId, !paid))}
        className={smallButtonStyles.secondary}
      >
        {paid ? <Undo2 aria-hidden /> : <Check aria-hidden />}
        {paid ? p.markUnpaid : p.markPaid}
      </button>
      <button
        type="button"
        disabled={pending}
        aria-label={p.delete}
        title={p.delete}
        onClick={() => {
          if (window.confirm(p.deleteConfirm)) startTransition(() => removePayment(paymentId));
        }}
        className={smallButtonStyles.ghost}
      >
        <Trash2 aria-hidden />
      </button>
    </div>
  );
}

export function AddContainerForm({ dealId, labels }: { dealId: string; labels: Labels }) {
  const [state, action, pending] = useActionState(saveContainer.bind(null, dealId, null), undefined);
  const form = useResetOnSuccess(state?.ok);
  const s = labels.shipments;

  return (
    <form ref={form} action={action} className="flex flex-col gap-3 border-t border-line p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr]">
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{labels.statusLabel}</span>
          <select name="status" defaultValue={ContainerStatus.PREPARING_DOCS} className={fieldStyles}>
            {CONTAINER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {s.status[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{s.reference}</span>
          <input name="reference" dir="ltr" maxLength={100} className={fieldStyles} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelStyles}>{s.notes}</span>
          <input name="notes" maxLength={500} className={fieldStyles} />
        </label>
      </div>
      <div>
        <SubmitButton pending={pending} label={s.add} pendingLabel={s.adding} />
      </div>
      <ErrorLine error={state?.error} labels={labels} />
    </form>
  );
}

type ContainerRow = { id: string; number: number; status: ContainerStatus; reference: string | null; notes: string | null };

export function ContainerEditor({ dealId, container, labels }: { dealId: string; container: ContainerRow; labels: Labels }) {
  const [state, action, pending] = useActionState(saveContainer.bind(null, dealId, container.id), undefined);
  const [removing, startTransition] = useTransition();
  const s = labels.shipments;
  const submit = (event: React.ChangeEvent<HTMLSelectElement>) => event.currentTarget.form?.requestSubmit();

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <select
        name="status"
        defaultValue={container.status}
        onChange={submit}
        disabled={pending}
        aria-label={labels.statusLabel}
        className={`${fieldStyles} h-7 w-auto text-sm`}
      >
        {CONTAINER_STATUSES.map((status) => (
          <option key={status} value={status}>
            {s.status[status]}
          </option>
        ))}
      </select>
      <input type="hidden" name="reference" value={container.reference ?? ""} />
      <input type="hidden" name="notes" value={container.notes ?? ""} />
      <button
        type="button"
        disabled={removing}
        aria-label={s.delete}
        title={s.delete}
        onClick={() => {
          if (window.confirm(format(s.deleteConfirm, { number: container.number }))) startTransition(() => removeContainer(container.id));
        }}
        className={smallButtonStyles.ghost}
      >
        <Trash2 aria-hidden />
      </button>
      <ErrorLine error={state?.error} labels={labels} />
    </form>
  );
}

