import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { changeRole, removeStaff, resendInvite } from "./actions";
import { InviteForm } from "./invite-form";

export const metadata = { title: "Staff accounts · Shot Chart" };

export default async function UsersPage() {
  const me = await requireAdmin("/admin/users");
  const admin = createAdminClient();

  const [{ data: authData, error }, { data: profiles }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 200 }),
    admin.from("profiles").select("id, display_name, role"),
  ]);

  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const staff = (authData?.users ?? [])
    .filter((u) => profileById.has(u.id))
    .map((u) => ({
      id: u.id,
      email: u.email ?? "",
      name: profileById.get(u.id)!.display_name,
      role: profileById.get(u.id)!.role,
      pending: !u.last_sign_in_at,
    }))
    .sort((a, b) => a.email.localeCompare(b.email));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Staff accounts</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Scorers can manage the roster and log shots. Admins can also invite and remove staff.
        </p>
      </section>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-3 font-semibold">Invite someone</h2>
        <InviteForm />
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Current staff ({staff.length})</h2>
        {error && <p className="text-sm text-red-600">Could not load accounts: {error.message}</p>}
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {staff.map((s) => {
                const isMe = s.id === me.id;
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-2 font-medium">{s.name || "—"}{isMe && " (you)"}</td>
                    <td className="px-4 py-2">{s.email}</td>
                    <td className="px-4 py-2">
                      {s.pending ? (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                          Invite pending
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {isMe ? (
                        <span className="capitalize">{s.role}</span>
                      ) : (
                        <form action={changeRole} className="flex items-center gap-2">
                          <input type="hidden" name="user_id" value={s.id} />
                          <select
                            name="role"
                            defaultValue={s.role}
                            className="rounded border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
                          >
                            <option value="scorer">Scorer</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button type="submit" className="text-xs font-medium text-[var(--brand)] hover:underline">
                            Save
                          </button>
                        </form>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {!isMe && (
                        <div className="flex justify-end gap-3">
                          {s.pending && (
                            <form action={resendInvite}>
                              <input type="hidden" name="email" value={s.email} />
                              <button type="submit" className="text-xs font-medium hover:underline">
                                Resend invite
                              </button>
                            </form>
                          )}
                          <form action={removeStaff}>
                            <input type="hidden" name="user_id" value={s.id} />
                            <button type="submit" className="text-xs font-medium text-red-600 hover:underline">
                              Remove
                            </button>
                          </form>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
