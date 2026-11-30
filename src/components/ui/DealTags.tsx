import { ContainerStatus, DealStatus } from "@/generated/prisma/enums";
import { Tag, type TagColor } from "./Tag";

const DEAL_COLOR: Record<DealStatus, TagColor> = {
  [DealStatus.ACTIVE]: "blue",
  [DealStatus.COMPLETED]: "green",
  [DealStatus.CANCELLED]: "gray",
};

const CONTAINER_COLOR: Record<ContainerStatus, TagColor> = {
  [ContainerStatus.PREPARING_DOCS]: "gray",
  [ContainerStatus.DOCS_READY]: "blue",
  [ContainerStatus.SHIPPED]: "orange",
  [ContainerStatus.ARRIVED]: "orange",
  [ContainerStatus.DELIVERED]: "green",
};

export function DealStatusTag({ status, label }: { status: DealStatus; label: string }) {
  return <Tag color={DEAL_COLOR[status]}>{label}</Tag>;
}

export function ContainerStatusTag({ status, label }: { status: ContainerStatus; label: string }) {
  return <Tag color={CONTAINER_COLOR[status]}>{label}</Tag>;
}
