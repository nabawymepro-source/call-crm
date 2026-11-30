import { notFound } from "next/navigation";
import { requireUser } from "@/server/session";
import { getCallForEdit } from "@/server/data/calls";
import { listProducts } from "@/server/data/products";
import { isManager } from "@/server/viewer";
import { getT } from "@/i18n/server";
import { toDateInput, toDateTimeInput } from "@/lib/time";
import { PageHeader } from "@/components/ui/PageHeader";
import { CallForm } from "../../CallForm";
import { DeleteCallButton } from "./DeleteCallButton";

export default async function EditCallPage({ params }: PageProps<"/calls/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const call = await getCallForEdit(user.viewer, id);
  if (!call) notFound();

  const [t, allProducts] = await Promise.all([getT(), listProducts(user.viewer, { includeInactive: true })]);
  const products = allProducts.filter((p) => p.active || call.productIds.includes(p.id));
  const tz = user.viewer.timeZone;
  const companyHref = `/companies/${call.company.id}`;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={t.call.editTitle}
        actions={isManager(user.viewer) && <DeleteCallButton callId={call.id} label={t.call.delete} confirmText={t.call.deleteConfirm} />}
      />
      <CallForm
        callId={call.id}
        t={t.call}
        results={t.results}
        products={products}
        returnTo={companyHref}
        cancelHref={companyHref}
        initial={{
          company: call.company,
          calledAt: toDateTimeInput(call.calledAt, tz),
          result: call.result,
          notes: call.notes,
          productIds: call.productIds,
          otherProducts: call.otherProducts ?? "",
          followUpOn: call.followUpOn ? toDateInput(call.followUpOn, tz) : "",
        }}
      />
    </div>
  );
}
