import { Suspense } from "react";
import { createPublicClient } from "@/lib/supabase/server";

// Phase 2 placeholder: proves the app can read Supabase data publicly.
// The MaxPreps-style team home page replaces this in Phase 6.
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Shot Chart</h1>
      <p className="mt-1 text-sm text-zinc-500">Setup check: data below is read live from Supabase.</p>
      <Suspense fallback={<p className="mt-8 text-zinc-500">Loading team…</p>}>
        <TeamSummary />
      </Suspense>
    </main>
  );
}

async function TeamSummary() {
  const supabase = await createPublicClient();

  const [{ data: team, error: teamError }, { data: games }, { count: shotCount }] =
    await Promise.all([
      supabase.from("teams").select("name, school, mascot, primary_color").limit(1).maybeSingle(),
      supabase
        .from("games")
        .select("id, opponent, game_date, home_away, team_score, opp_score, status")
        .order("game_date", { ascending: false }),
      supabase.from("shots").select("id", { count: "exact", head: true }),
    ]);

  if (teamError) {
    return <p className="mt-8 text-red-600">Could not reach Supabase: {teamError.message}</p>;
  }
  if (!team) {
    return <p className="mt-8 text-zinc-500">No team yet. Add one in Phase 4.</p>;
  }

  return (
    <section className="mt-8 space-y-6">
      <div
        className="rounded-lg px-5 py-4 text-white"
        style={{ backgroundColor: team.primary_color }}
      >
        <div className="text-xl font-semibold">
          {team.name} {team.mascot}
        </div>
        <div className="text-sm opacity-80">{team.school}</div>
      </div>

      <div>
        <h2 className="mb-2 font-semibold">Games</h2>
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {(games ?? []).map((g) => {
            const result =
              g.team_score != null && g.opp_score != null
                ? `${g.team_score > g.opp_score ? "W" : g.team_score < g.opp_score ? "L" : "T"} ${g.team_score}-${g.opp_score}`
                : g.status;
            return (
              <li key={g.id} className="flex justify-between px-4 py-2 text-sm">
                <span>
                  {g.game_date} · {g.home_away === "away" ? "@" : "vs"} {g.opponent}
                </span>
                <span className="font-mono">{result}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-sm text-zinc-500">{shotCount ?? 0} shots logged.</p>
    </section>
  );
}
