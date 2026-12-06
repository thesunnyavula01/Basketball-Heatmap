import Link from "next/link";
import { createPublicClient } from "@/lib/supabase/server";
import { formatHeight, getCurrentSeason, getTeam, gradeLabel } from "@/lib/team";

export const metadata = { title: "Roster · Shot Chart" };

export default async function PlayersPage() {
  const team = await getTeam();
  if (!team) {
    return <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 text-zinc-500">No team has been set up yet.</main>;
  }

  const supabase = await createPublicClient();
  const [{ data: players }, season] = await Promise.all([
    supabase
      .from("players")
      .select("id, first_name, last_name, jersey_number, position, grade, height_inches")
      .eq("team_id", team.id)
      .eq("active", true)
      .order("jersey_number", { ascending: true, nullsFirst: false })
      .order("last_name"),
    getCurrentSeason(team.id),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {team.name} {team.mascot} Roster
        </h1>
        {season && <span className="text-sm text-zinc-500">{season.label}</span>}
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-[var(--brand)] text-left text-xs uppercase tracking-wide text-[var(--brand-text)]">
            <tr>
              <th className="w-16 px-4 py-2">#</th>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Pos</th>
              <th className="px-4 py-2">Gr</th>
              <th className="px-4 py-2">Ht</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {(players ?? []).map((p, i) => (
              <tr key={p.id} className={i % 2 ? "bg-zinc-50 dark:bg-zinc-900/50" : ""}>
                <td className="px-4 py-2.5 font-mono text-base font-bold">{p.jersey_number ?? "—"}</td>
                <td className="px-4 py-2.5 font-semibold">
                  <Link href={`/players/${p.id}`} className="text-[var(--brand)] hover:underline dark:text-inherit">
                    {p.first_name} {p.last_name}
                  </Link>
                </td>
                <td className="px-4 py-2.5">{p.position ?? "—"}</td>
                <td className="px-4 py-2.5">{gradeLabel(p.grade)}</td>
                <td className="px-4 py-2.5">{formatHeight(p.height_inches)}</td>
              </tr>
            ))}
            {(players ?? []).length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                  No players on the roster yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
