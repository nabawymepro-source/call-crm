import { notFound } from "next/navigation";
import { requireUser } from "@/server/session";
import { getCompanyForEdit } from "@/server/data/companies";
import { isManager } from "@/server/viewer";
import { getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { DeleteCompanyForm, EditCompanyForm, MergeCompanyForm } from "./CompanyForms";

export default async function EditCompanyPage({ params }: PageProps<"/companies/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const [t, company] = await Promise.all([getT(), getCompanyForEdit(user.viewer, id)]);
  if (!company) notFound();

  const labels = { edit: t.companyEdit, call: t.call };
  const manager = isManager(user.viewer);
  const callCount = manager ? await user.db.call.count({ where: { companyId: company.id } }) : 0;

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title={format(t.companyEdit.title, { name: company.name })} />
      <EditCompanyForm company={company} labels={labels} />
      {manager && (
        <>
          <MergeCompanyForm company={company} labels={labels} />
          <DeleteCompanyForm company={company} callCount={callCount} labels={labels} />
        </>
      )}
    </div>
  );
}
