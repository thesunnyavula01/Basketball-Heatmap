import Link from "next/link";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Staff · Shot Chart" };

const NOTICES: Record<string, string> = {
  admin_only: "Only admins can manage staff accounts.",
};

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const user = await requireStaff();
  const params = await searchParams;
  const notice = typeof params.error === "string" ? NOTICES[params.error] : undefined;
  const welcome = params.welcome === "1";

  const cards = [
    { href: "/admin/roster", title: "Roster", body: "Add players, jersey numbers and positions.", soon: false },
    { href: "/admin/games", title: "Games", body: "Schedule games, go live and enter final scores.", soon: false },
    { href: "/admin/team", title: "Team", body: "Name, colors, logo, three-point line and seasons.", soon: false },
    ...(user.profile.role === "admin"
      ? [{ href: "/admin/users", title: "Staff accounts", body: "Invite coaches and stat-keepers.", soon: false }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Welcome{user.profile.display_name ? `, ${user.profile.display_name}` : ""}
        </h1>
        <p className="text-sm text-zinc-500">
          Signed in as {user.email} · {user.profile.role === "admin" ? "Admin" : "Scorer"}
        </p>
      </div>

      {welcome && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Password saved. You&apos;re all set.
        </p>
      )}
      {notice && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {notice}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded-xl border border-zinc-200 p-4 hover:border-[var(--brand)] dark:border-zinc-800"
          >
            <div className="flex items-center justify-between font-semibold">
              {c.title}
              {c.soon && <span className="text-xs font-normal text-zinc-400">Coming soon</span>}
            </div>
            <p className="mt-1 text-sm text-zinc-500">{c.body}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
