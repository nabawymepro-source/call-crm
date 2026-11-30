import { CallResult } from "@/generated/prisma/enums";

const TONE: Record<CallResult, string> = {
  INTERESTED: "bg-good-soft text-good-ink",
  NOT_INTERESTED: "bg-bad-soft text-bad-ink",
  CALL_BACK: "bg-warn-soft text-warn-ink",
  NO_ANSWER: "bg-idle-soft text-idle-ink",
};

export function ResultBadge({ result, label }: { result: CallResult; label: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium ${TONE[result]}`}>
      {label}
    </span>
  );
}
