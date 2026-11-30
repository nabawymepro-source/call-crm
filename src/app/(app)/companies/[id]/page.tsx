import { notFound } from "next/navigation";
import { requireUser } from "@/server/session";
import { getCompanyWithHistory } from "@/server/data/companies";
import { isManager } from "@/server/viewer";
import { getFormatters, getT } from "@/i18n/server";
import { CompanyRecord } from "@/components/company/CompanyRecord";

export default async function CompanyPage({ params }: PageProps<"/companies/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getCompanyWithHistory(user.viewer, id);
  if (!data) notFound();

  const [t, fmt] = await Promise.all([getT(), getFormatters(user.viewer.timeZone)]);
  const canEdit = (callUserId: string) => isManager(user.viewer) || callUserId === user.id;

  return <CompanyRecord data={data} t={t} fmt={fmt} canEdit={canEdit} layout="page" />;
}
