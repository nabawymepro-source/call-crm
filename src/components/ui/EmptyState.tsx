import type { ReactNode } from "react";

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <p className="max-w-sm text-sm text-ink-soft">{message}</p>
      {action}
    </div>
  );
}
