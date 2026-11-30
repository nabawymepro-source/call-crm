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
        <p className="mt-1 text-sm text-slate-500">{t.staff.subtitle}</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-start font-medium">{t.staff.name}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.email}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.role}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.status}</th>
              <th className="px-4 py-3 text-start font-medium">{t.staff.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {people.map((person) => (
              <tr key={person.id} className={person.active ? "" : "text-slate-400"}>
                <td className="px-4 py-3 font-medium">{person.name}</td>
                <td className="px-4 py-3" dir="ltr">
                  <span className="block text-start">{person.email}</span>
                </td>
                <td className="px-4 py-3">{t.roles[person.role]}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      person.active ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {person.active ? t.staff.active : t.staff.inactive}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {person.id === manager.id ? (
                    <span className="text-xs text-slate-400">{t.staff.you}</span>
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
