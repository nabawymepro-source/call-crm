import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { smallButtonStyles } from "./styles";

type Props = {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params: Record<string, string>;
  labels: { previous: string; next: string; range: string };
};

export function Pager({ page, pageSize, total, basePath, params, labels }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (target: number) => {
    const search = new URLSearchParams({ ...params, ...(target > 1 ? { page: String(target) } : {}) });
    return `${basePath}${search.size ? `?${search}` : ""}`;
  };

  return (
    <nav className="flex items-center justify-between gap-2 text-sm text-ink-faint">
      <span>{labels.range}</span>
      <span className="flex gap-1">
        {page > 1 && (
          <Link href={href(page - 1)} className={smallButtonStyles.secondary}>
            <ChevronRight className="ltr:rotate-180" aria-hidden />
            {labels.previous}
          </Link>
        )}
        {page < pages && (
          <Link href={href(page + 1)} className={smallButtonStyles.secondary}>
            {labels.next}
            <ChevronLeft className="ltr:rotate-180" aria-hidden />
          </Link>
        )}
      </span>
    </nav>
  );
}
