"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PhoneCall, Shuffle, UserPlus, UserX } from "lucide-react";
import { assignAction, distributeAction, type AssignResult } from "@/server/actions/call-list";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";
import { CompanyMark } from "@/components/company/CompanyRecord";
import { buttonStyles, fieldStyles, smallButtonStyles, tableStyles } from "@/components/ui/styles";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";

export type AssignRow = {
  id: string;
  name: string;
  phone: string | null;
  assignee: string | null;
};

type Person = { id: string; name: string };

type Props = { rows: AssignRow[]; people: Person[]; t: Dictionary["callList"]; numberLocale: string; whatsappLabel: string };

export function AssignTable({ rows, people, t, numberLocale, whatsappLabel }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState("");
  const [splitMode, setSplitMode] = useState(false);
  const [splitPeople, setSplitPeople] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const allSelected = rows.length > 0 && selected.size === rows.length;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function finish(result: AssignResult) {
    if (result.ok) {
      setMessage({ ok: true, text: format(t.done, { count: new Intl.NumberFormat(numberLocale).format(result.count) }) });
      setSelected(new Set());
      setSplitMode(false);
      setSplitPeople(new Set());
      setTarget("");
      router.refresh();
    } else {
      setMessage({ ok: false, text: t.errors[result.error] });
    }
  }

  function run(action: () => Promise<AssignResult>) {
    setMessage(null);
    startTransition(async () => finish(await action()));
  }

  const ids = [...selected];

  return (
    <div className="flex flex-col gap-3">
      {selected.size > 0 && (
        <div className="sticky top-0 z-10 flex flex-col gap-2 rounded-lg border border-line bg-surface p-2 shadow-light">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-1 text-sm font-medium">{format(t.selected, { count: new Intl.NumberFormat(numberLocale).format(selected.size) })}</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label={t.assign} className={`${fieldStyles} w-auto`}>
              <option value="">{t.choosePerson}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={pending || !target}
              onClick={() => run(() => assignAction(ids, target))}
              className={buttonStyles.primary}
            >
              <UserPlus aria-hidden />
              {t.assign}
            </button>
            <button type="button" disabled={pending} onClick={() => setSplitMode((v) => !v)} className={buttonStyles.secondary}>
              <Shuffle aria-hidden />
              {t.distribute}
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => assignAction(ids, null))} className={buttonStyles.ghost}>
              <UserX aria-hidden />
              {t.unassign}
            </button>
          </div>
          {splitMode && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
              <span className="text-sm text-ink-faint">{t.distributeHint}</span>
              {people.map((p) => (
                <label
                  key={p.id}
                  className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-line px-2 text-sm has-checked:border-brand-line has-checked:bg-brand-soft has-checked:text-brand-soft-ink"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={splitPeople.has(p.id)}
                    onChange={() =>
                      setSplitPeople((current) => {
                        const next = new Set(current);
                        if (next.has(p.id)) next.delete(p.id);
                        else next.add(p.id);
                        return next;
                      })
                    }
                  />
                  {p.name}
                </label>
              ))}
              <button
                type="button"
                disabled={pending || splitPeople.size === 0}
                onClick={() => run(() => distributeAction(ids, [...splitPeople]))}
                className={buttonStyles.primary}
              >
                {t.apply}
              </button>
            </div>
          )}
        </div>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-good-ink" : "text-danger"}`}>
          {message.text}
        </p>
      )}

      <div className={tableStyles.wrap}>
        <table className={`${tableStyles.table} min-w-[720px]`}>
          <thead>
            <tr className={tableStyles.headRow}>
              <th className={`${tableStyles.head} w-8`}>
                <input
                  type="checkbox"
                  aria-label={t.selectAll}
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
                  className="size-3.5 accent-[var(--brand)]"
                />
              </th>
              <th className={tableStyles.head}>{t.company}</th>
              <th className={tableStyles.head}>{t.assignedTo}</th>
              <th className={tableStyles.head} />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className={`${tableStyles.row} ${selected.has(row.id) ? "bg-selected" : ""}`}>
                <td className={tableStyles.cell}>
                  <input
                    type="checkbox"
                    aria-label={row.name}
                    checked={selected.has(row.id)}
                    onChange={() => toggle(row.id)}
                    className="size-3.5 accent-[var(--brand)]"
                  />
                </td>
                <td className={`${tableStyles.cell} max-w-0 text-ink`}>
                  <span className="flex items-center gap-2">
                    <CompanyMark name={row.name} />
                    <span className="truncate font-medium">{row.name}</span>
                    {row.phone && (
                      <a href={`tel:${row.phone}`} dir="ltr" className="shrink-0 text-xs text-ink-faint hover:text-brand">
                        {row.phone}
                      </a>
                    )}
                    <WhatsAppLink phone={row.phone} label={whatsappLabel} compact />
                  </span>
                </td>
                <td className={`${tableStyles.cell} whitespace-nowrap`}>
                  {row.assignee ?? <span className="text-ink-light">{t.nobody}</span>}
                </td>
                <td className={`${tableStyles.cell} text-end`}>
                  <Link href={`/calls/new?companyId=${row.id}`} className={smallButtonStyles.secondary}>
                    <PhoneCall aria-hidden />
                    {t.logCall}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
