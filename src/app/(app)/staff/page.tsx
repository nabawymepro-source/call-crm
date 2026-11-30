import { requireManager } from "@/server/session";
import { getT } from "@/i18n/server";
import Link from "next/link";
import { smallButtonStyles, tableStyles } from "@/components/ui/styles";
import { Tag } from "@/components/ui/Tag";
import { AddStaffForm } from "./AddStaffForm";
import { StaffActiveToggle } from "./StaffActiveToggle";

export default async function StaffPage() {
  const [manager, t] = await Promise.all([requireManager(), getT()]);
  const people = await manager.db.user.findMany({
    select: { id: true, name: true, email: true, role: true, active: true },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold">{t.staff.title}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t.staff.subtitle}</p>
      </div>

      <div className={tableStyles.wrap}>
        <table className={tableStyles.table}>
          <thead>
            <tr className={tableStyles.headRow}>
              <th className={tableStyles.head}>{t.staff.name}</th>
              <th className={tableStyles.head}>{t.staff.email}</th>
              <th className={tableStyles.head}>{t.staff.role}</th>
              <th className={tableStyles.head}>{t.staff.status}</th>
              <th className={tableStyles.head}>{t.staff.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {people.map((person) => (
              <tr key={person.id} className={`${tableStyles.row} ${person.active ? "" : "[&_td]:text-ink-light"}`}>
                <td className={`${tableStyles.cell} font-medium`}>{person.name}</td>
                <td className={`${tableStyles.cell}`} dir="ltr">
                  <span className="block text-start">{person.email}</span>
                </td>
                <td className={`${tableStyles.cell}`}>{t.roles[person.role]}</td>
                <td className={`${tableStyles.cell}`}>
                  <Tag color={person.active ? "green" : "gray"}>{person.active ? t.staff.active : t.staff.inactive}</Tag>
                </td>
                <td className={`${tableStyles.cell}`}>
                  <span className="flex items-center gap-1.5">
                    <Link href={`/staff/${person.id}`} className={smallButtonStyles.secondary}>
                      {t.staff.edit}
                    </Link>
                    {person.id === manager.id ? (
                      <span className="text-xs text-ink-faint">{t.staff.you}</span>
                    ) : (
                      <StaffActiveToggle
                        userId={person.id}
                        active={person.active}
                        label={person.active ? t.staff.deactivate : t.staff.activate}
                      />
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AddStaffForm t={t.staff} roles={t.roles} />
    </div>
  );
}
