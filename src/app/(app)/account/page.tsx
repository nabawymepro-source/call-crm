import { requireUser } from "@/server/session";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function AccountPage() {
  const [user, t] = await Promise.all([requireUser(), getT()]);

  return (
    <div className="flex max-w-md flex-col gap-4">
      <PageHeader title={t.account.title} subtitle={t.account.subtitle} />
      <div className="flex flex-col gap-0.5 text-sm">
        <span className="font-medium">{user.name}</span>
        <span className="text-ink-faint" dir="ltr">
          <span className="block text-start">{user.email}</span>
        </span>
        <span className="text-ink-faint">{t.roles[user.role]}</span>
      </div>
      <ChangePasswordForm t={t.account} />
    </div>
  );
}
