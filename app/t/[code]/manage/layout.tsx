import Link from "next/link";
import { requireMember } from "@/lib/team";

export default async function ManageLayout({ children, params }: LayoutProps<"/t/[code]/manage">) {
  const { code } = await params;
  const { isOwner } = await requireMember(code);
  const base = `/t/${code}/manage`;

  const links = [
    { href: base, label: "Overview" },
    { href: `${base}/roster`, label: "Roster" },
    { href: `${base}/games`, label: "Games" },
    { href: `${base}/team`, label: isOwner ? "Team & seasons" : "Seasons" },
    { href: `${base}/members`, label: "Sharing & admins" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
      <nav className="mb-6 flex flex-wrap items-center gap-1 border-b border-zinc-200 pb-2 text-sm dark:border-zinc-800">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-md px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            {l.label}
          </Link>
        ))}
        <Link href={`/t/${code}`} className="ml-auto rounded-md px-3 py-1.5 font-medium text-[var(--brand)] hover:underline dark:text-inherit">
          View shared page →
        </Link>
      </nav>
      {children}
    </div>
  );
}
