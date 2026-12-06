import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireMember, teamDisplayName } from "@/lib/team";

export const metadata = { title: "Manage team · Shot Chart" };

const NOTICES: Record<string, string> = {
  owner_only: "Only the team owner can do that.",
};

export default async function ManageHome({ params, searchParams }: PageProps<"/t/[code]/manage">) {
  const { code } = await params;
  const { team, user, isOwner } = await requireMember(code);
  const query = await searchParams;
  const base = `/t/${code}/manage`;
  const notice = typeof query.notice === "string" ? NOTICES[query.notice] : undefined;

  const supabase = await createClient();
  const [{ count: players }, { count: games }, { count: shots }] = await Promise.all([
    supabase.from("players").select("id", { count: "exact", head: true }).eq("team_id", team.id).eq("active", true),
    supabase.from("games").select("id", { count: "exact", head: true }).eq("team_id", team.id),
    supabase.from("shots").select("id", { count: "exact", head: true }).eq("team_id", team.id),
  ]);

  const steps = [
    { done: (players ?? 0) > 0, href: `${base}/roster`, title: "Add your players", body: "Jersey numbers, names and positions." },
    { done: (games ?? 0) > 0, href: `${base}/games`, title: "Add a game", body: "Opponent, date, home or away." },
    { done: (shots ?? 0) > 0, href: `${base}/games`, title: "Track shots", body: "Open a game and tap Track shots, then tap the court." },
    { done: false, href: `${base}/members`, title: "Share the link", body: "Send the team link to parents and players, and invite other coaches as admins." },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{teamDisplayName(team)}</h1>
        <p className="text-sm text-zinc-500">
          {user.displayName || user.email} · {isOwner ? "Owner" : "Admin"}
        </p>
      </div>

      {query.welcome === "1" && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Team created. Here&apos;s how to get it ready.
        </p>
      )}
      {query.joined === "1" && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          You joined {teamDisplayName(team)} as an admin.
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {notice}
        </p>
      )}

      <ol className="grid gap-3 sm:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link
              href={s.href}
              className="flex h-full gap-3 rounded-xl border border-zinc-200 p-4 hover:border-[var(--brand)] dark:border-zinc-800"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black ${
                  s.done ? "bg-emerald-600 text-white" : "bg-[var(--brand)] text-[var(--brand-text)]"
                }`}
              >
                {s.done ? "✓" : i + 1}
              </span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="mt-0.5 block text-sm text-zinc-500">{s.body}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <p className="text-sm text-zinc-500">
        {players ?? 0} active player{players === 1 ? "" : "s"} · {games ?? 0} game{games === 1 ? "" : "s"} · {shots ?? 0} shots logged
      </p>
    </div>
  );
}
