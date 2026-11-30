import type { InputHTMLAttributes } from "react";
import { fieldStyles, labelStyles } from "./ui/styles";

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string };

export function TextField({ label, name, hint, ...input }: Props) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelStyles}>{label}</span>
      <input name={name} className={fieldStyles} {...input} />
      {hint && <span className="text-xs text-ink-faint">{hint}</span>}
    </label>
  );
}
