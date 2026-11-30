import { CallResult } from "@/generated/prisma/enums";
import { Tag, type TagColor } from "./Tag";

const COLOR: Record<CallResult, TagColor> = {
  INTERESTED: "green",
  NOT_INTERESTED: "red",
  CALL_BACK: "orange",
  NO_ANSWER: "gray",
};

export function ResultBadge({ result, label }: { result: CallResult; label: string }) {
  return <Tag color={COLOR[result]}>{label}</Tag>;
}
