import { notFound } from "next/navigation";
import { requireManager } from "@/server/session";
import { getStaffMember } from "@/server/data/accounts";
import { getT } from "@/i18n/server";
import { format } from "@/i18n/dictionaries";
import { PageHeader } from "@/components/ui/PageHeader";
import { EditStaffForm, ResetPasswordForm } from "./StaffForms";

export default async function EditStaffPage({ params }: PageProps<"/staff/[id]">) {
  const manager = await requireManager();
  const { id } = await params;
  const [t, person] = await Promise.all([getT(), getStaffMember(manager.viewer, id)]);
  if (!person) notFound();

  const labels = { staff: t.staff, account: t.account, roles: t.roles, cancel: t.call.cancel };

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title={format(t.staff.editTitle, { name: person.name })} />
      <EditStaffForm person={person} labels={labels} />
      <ResetPasswordForm personId={person.id} labels={labels} />
    </div>
  );
}
