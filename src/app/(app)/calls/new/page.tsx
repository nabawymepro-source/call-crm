import { requireUser } from "@/server/session";
import { listProducts } from "@/server/data/products";
import { getT } from "@/i18n/server";
import { toDateTimeInput } from "@/lib/time";
import { PageHeader } from "@/components/ui/PageHeader";
import { CallForm } from "../CallForm";

export default async function NewCallPage({ searchParams }: PageProps<"/calls/new">) {
  const user = await requireUser();
  const { companyId, name } = await searchParams;
  const [t, products] = await Promise.all([getT(), listProducts(user.viewer)]);

  const company =
    typeof companyId === "string"
      ? await user.db.company.findUnique({
          where: { id: companyId },
          select: { id: true, name: true, contactPerson: true, phone: true, email: true, country: true },
        })
      : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader title={t.call.newTitle} />
      <CallForm
        callId={null}
        t={t.call}
        results={t.results}
        products={products}
        initialCompanyText={typeof name === "string" ? name.slice(0, 200) : ""}
        returnTo={company ? `/companies/${company.id}` : "/"}
        cancelHref={company ? `/companies/${company.id}` : "/"}
        initial={{
          company,
          calledAt: toDateTimeInput(new Date(), user.viewer.timeZone),
          result: null,
          notes: "",
          productIds: [],
          otherProducts: "",
          followUpOn: "",
        }}
      />
    </div>
  );
}
