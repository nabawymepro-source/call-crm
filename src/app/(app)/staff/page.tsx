import { requireManager } from "@/server/session";
import { getT } from "@/i18n/server";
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
        <h1 className="text-2xl font-bold">{t.staff.title}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t.staff.subtitle}</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-surface-muted text-ink-soft">
            <tr>
              <th className="px-4 py-3 text-start font-medium">{t.staff.name}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.email}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.role}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.status}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {people.map((person) => (
              <tr key={person.id} className={person.active ? "" : "text-ink-faint"}>
                <td className="px-4 py-3 font-medium">{person.name}</td>
                <td className="px-4 py-3" dir="ltr">
                  <span className="block text-start">{person.email}</span>
                </td>
                <td className="px-4 py-3">{t.roles[person.role]}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      person.active ? "bg-good-soft text-good-ink" : "bg-idle-soft text-ink-soft"
                    }`}
                  >
                    {person.active ? t.staff.active : t.staff.inactive}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {person.id === manager.id ? (
                    <span className="text-xs text-ink-faint">{t.staff.you}</span>
                  ) : (
                    <StaffActiveToggle
                      userId={person.id}
                      active={person.active}
                      label={person.active ? t.staff.deactivate : t.staff.activate}
                    />
                  )}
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
