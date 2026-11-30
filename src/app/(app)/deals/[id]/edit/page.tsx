import { notFound } from "next/navigation";
import { requireUser } from "@/server/session";
import { isManager } from "@/server/viewer";
import { getDeal } from "@/server/data/deals";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { DealForm } from "../../DealForm";
import { DeleteDealButton } from "./DeleteDealButton";

export default async function EditDealPage({ params }: PageProps<"/deals/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const [deal, t] = await Promise.all([getDeal(user.viewer, id), getT()]);
  if (!deal) notFound();
  const manager = isManager(user.viewer);
  const people = manager
    ? await user.viewer.db.user.findMany({
        where: { OR: [{ active: true }, { id: deal.ownerId }] },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader title={t.deals.edit} subtitle={deal.company.name} />
      <DealForm
        dealId={deal.id}
        companyId={deal.company.id}
        callId={null}
        initial={{
          title: deal.title,
          totalAmount: String(deal.totalAmount),
          currency: deal.currency,
          status: deal.status,
          notes: deal.notes ?? "",
          ownerId: deal.ownerId,
        }}
        people={people}
        cancelHref={`/deals/${deal.id}`}
        labels={t.deals}
      />
      {manager && <DeleteDealButton dealId={deal.id} labels={t.deals} />}
    </div>
  );
}
