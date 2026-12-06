import Link from "next/link";
import { requireStaff } from "@/lib/auth";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireStaff();
  const isAdmin = user.profile.role === "admin";

  const links = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/roster", label: "Roster" },
    { href: "/admin/games", label: "Games" },
    { href: "/admin/team", label: "Team" },
    ...(isAdmin ? [{ href: "/admin/users", label: "Staff accounts" }] : []),
  ];

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
      <nav className="mb-6 flex flex-wrap gap-1 border-b border-zinc-200 pb-2 text-sm dark:border-zinc-800">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-md px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
