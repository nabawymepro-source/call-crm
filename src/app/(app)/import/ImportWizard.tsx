"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { CircleCheck, FileSpreadsheet, LoaderCircle, Upload } from "lucide-react";
import { confirmImport, previewImportAction, readImportFile } from "@/server/actions/import";
import type { ColumnMapping, ImportField } from "@/server/data/import";
import type { Sheet } from "@/lib/spreadsheet";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";
import { Tag, type TagColor } from "@/components/ui/Tag";
import { buttonStyles, fieldStyles, labelStyles, panelStyles, tableStyles } from "@/components/ui/styles";

const FIELDS: ImportField[] = ["name", "contactPerson", "phone", "email", "country"];
const PREVIEW_LIMIT = 200;
const STATUS_COLOR: Record<string, TagColor> = { new: "green", existing: "blue", duplicate: "gray", invalid: "red" };

type Loaded = { fileName: string; sheet: Sheet; mapping: ColumnMapping };
type Preview = Extract<Awaited<ReturnType<typeof previewImportAction>>, { ok: true }>;
type Done = { created: number; updated: number };

export function ImportWizard({ t, numberLocale }: { t: Dictionary["importer"]; numberLocale: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<keyof Dictionary["importer"]["errors"] | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const num = (n: number) => new Intl.NumberFormat(numberLocale).format(n);

  function reset() {
    setLoaded(null);
    setPreview(null);
    setDone(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPreview(null);
    const data = new FormData();
    data.set("file", file);
    startTransition(async () => {
      const result = await readImportFile(data);
      if (result.ok) setLoaded({ fileName: result.fileName, sheet: result.sheet, mapping: result.mapping });
      else setError(result.error);
    });
  }

  function setColumn(field: ImportField, value: string) {
    if (!loaded) return;
    setPreview(null);
    setLoaded({ ...loaded, mapping: { ...loaded.mapping, [field]: value === "" ? null : Number(value) } });
  }

  function check() {
    if (!loaded) return;
    setError(null);
    startTransition(async () => {
      const result = await previewImportAction(loaded.sheet, loaded.mapping);
      if (result.ok) setPreview(result);
      else setError(result.error);
    });
  }

  function runImport() {
    if (!loaded) return;
    startTransition(async () => {
      const result = await confirmImport(loaded.sheet, loaded.mapping);
      if (result.ok) setDone({ created: result.created, updated: result.updated });
      else setError(result.error);
    });
  }

  if (done) {
    return (
      <section className={`${panelStyles} flex flex-col items-start gap-3 p-4`}>
        <p className="flex items-center gap-2 text-sm font-medium text-good-ink">
          <CircleCheck className="size-4" aria-hidden />
          {format(t.done, { created: num(done.created), updated: num(done.updated) })}
        </p>
        <div className="flex gap-2">
          <Link href="/companies" className={buttonStyles.primary}>
            {t.viewCompanies}
          </Link>
          <button type="button" onClick={reset} className={buttonStyles.secondary}>
            {t.importAnother}
          </button>
        </div>
      </section>
    );
  }

  const errorText = error ? <p role="alert" className="text-sm text-danger">{t.errors[error]}</p> : null;

  if (!loaded) {
    return (
      <section className={`${panelStyles} flex flex-col items-center gap-3 px-4 py-10 text-center`}>
        <FileSpreadsheet className="size-8 stroke-[1.4] text-ink-faint" aria-hidden />
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          onChange={(e) => onFile(e.target.files?.[0])}
          aria-label={t.chooseFile}
        />
        <button type="button" disabled={pending} onClick={() => inputRef.current?.click()} className={buttonStyles.primary}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
          {pending ? t.reading : t.chooseFile}
        </button>
        {errorText}
      </section>
    );
  }

  const firstRow = loaded.sheet.rows[0] ?? [];
  const willCreate = preview?.totals.new ?? 0;
  const willFill = preview?.totals.filled ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <section className={`${panelStyles} flex flex-col gap-4 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm">
            <FileSpreadsheet className="size-4 stroke-[1.6] text-ink-faint" aria-hidden />
            {format(t.fileInfo, { file: loaded.fileName, rows: num(loaded.sheet.rows.length) })}
          </p>
          <button type="button" onClick={reset} className={buttonStyles.ghost}>
            {t.changeFile}
          </button>
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t.mappingTitle}</h2>
          <p className="mt-0.5 text-sm text-ink-faint">{t.mappingHint}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map((field) => {
            const index = loaded.mapping[field];
            return (
              <label key={field} className="flex flex-col gap-1">
                <span className={labelStyles}>
                  {t.fields[field]}
                  {field === "name" && " *"}
                </span>
                <select value={index ?? ""} onChange={(e) => setColumn(field, e.target.value)} className={fieldStyles}>
                  <option value="">{t.notInFile}</option>
                  {loaded.sheet.headers.map((header, i) => (
                    <option key={i} value={i}>
                      {header}
                    </option>
                  ))}
                </select>
                {index !== null && firstRow[index] && (
                  <span className="truncate text-xs text-ink-faint">{format(t.sample, { value: firstRow[index] })}</span>
                )}
              </label>
            );
          })}
        </div>
        {errorText}
        <div>
          <button type="button" disabled={pending || loaded.mapping.name === null} onClick={check} className={buttonStyles.secondary}>
            {pending && !preview ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
            {pending && !preview ? t.checking : t.preview}
          </button>
        </div>
      </section>

      {preview && (
        <section className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["new", "existing", "duplicate", "invalid"] as const).map((key) => (
              <div key={key} className="rounded-lg border border-line bg-surface px-3 py-2.5">
                <p className="text-xs font-semibold text-ink-faint">{t.totals[key]}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{num(preview.totals[key])}</p>
              </div>
            ))}
          </div>
          {willFill > 0 && <p className="text-sm text-ink-soft">{format(t.filledNote, { count: num(willFill) })}</p>}

          <div className={tableStyles.wrap}>
            <table className={`${tableStyles.table} min-w-[560px]`}>
              <thead>
                <tr className={tableStyles.headRow}>
                  <th className={`${tableStyles.head} w-16`}>{t.row}</th>
                  <th className={tableStyles.head}>{t.fields.name}</th>
                  <th className={tableStyles.head}>{t.result}</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, PREVIEW_LIMIT).map((row) => (
                  <tr key={row.row} className={tableStyles.row}>
                    <td className={`${tableStyles.cell} tabular-nums`}>{num(row.row)}</td>
                    <td className={`${tableStyles.cell} max-w-0`}>
                      <span className="block truncate">{row.name || "—"}</span>
                    </td>
                    <td className={tableStyles.cell}>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Tag color={STATUS_COLOR[row.status]}>{t.status[row.status]}</Tag>
                        {row.matchName && row.matchName !== row.name && (
                          <span className="text-xs text-ink-faint">{format(t.matches, { name: row.matchName })}</span>
                        )}
                        {row.fills.length > 0 && (
                          <span className="text-xs text-ink-faint">
                            {format(t.fills, { fields: new Intl.ListFormat(numberLocale).format(row.fills.map((f) => t.fields[f])) })}
                          </span>
                        )}
                        {row.issues.map((issue) => (
                          <span key={issue} className="text-xs text-danger">
                            {t.issues[issue]}
                          </span>
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.rows.length > PREVIEW_LIMIT && (
            <p className="text-xs text-ink-faint">{format(t.showingFirst, { count: num(PREVIEW_LIMIT) })}</p>
          )}

          {willCreate === 0 && willFill === 0 ? (
            <p className="text-sm text-ink-soft">{t.nothingToDo}</p>
          ) : (
            <div>
              <button type="button" disabled={pending} onClick={runImport} className={buttonStyles.primary}>
                {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
                {pending ? t.importing : willCreate > 0 ? format(t.confirm, { count: num(willCreate) }) : t.confirmUpdateOnly}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
