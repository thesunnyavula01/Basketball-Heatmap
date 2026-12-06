import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ShotTracker } from "./shot-tracker";

/** Server clock at render time (read after the request-time data, so it is per request). */
async function renderTime() {
  return Date.now();
}

export const metadata = { title: "Live tracking · Shot Chart" };

export default async function TrackPage({ params }: PageProps<"/games/[id]/track">) {
  const { id } = await params;
  await requireStaff(`/games/${id}/track`);

  const supabase = await createClient();
  const { data: game } = await supabase
    .from("games")
    .select("*, seasons!inner(label, teams!inner(id, name, mascot, three_point_rule))")
    .eq("id", id)
    .maybeSingle();
  if (!game) notFound();

  const team = game.seasons.teams;
  // When this HTML was made; the tracker prefers a newer copy saved on the device (offline reload)
  const renderedAt = await renderTime();
  const [{ data: players }, { data: shots }, { data: freeThrows }] = await Promise.all([
    supabase
      .from("players")
      .select("id, first_name, last_name, jersey_number, active")
      .eq("team_id", team.id)
      .order("jersey_number", { ascending: true, nullsFirst: false })
      .order("last_name"),
    supabase
      .from("shots")
      .select("id, player_id, x_ft, y_ft, made, is_three, period, created_at")
      .eq("game_id", id)
      .order("created_at"),
    supabase
      .from("free_throws")
      .select("id, player_id, made, period, created_at")
      .eq("game_id", id)
      .order("created_at"),
  ]);

  // Show active players, plus any inactive player who already has stats in this game
  const withStats = new Set([...(shots ?? []), ...(freeThrows ?? [])].map((r) => r.player_id));
  const roster = (players ?? []).filter((p) => p.active || withStats.has(p.id));

  return (
    <main className="flex-1 bg-zinc-100 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl px-3 py-3">
        <div className="mb-2 flex items-center justify-between text-sm">
          <Link href={`/admin/games?season=${game.season_id}`} className="text-zinc-500 hover:underline">
            ← Games
          </Link>
          <span className="flex items-center gap-3 text-zinc-500">
            <Link href={`/games/${game.id}`} className="hover:underline">
              Public view
            </Link>
            <span>{game.seasons.label}</span>
          </span>
        </div>
        {roster.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="font-medium">Add players to the roster before tracking shots.</p>
            <Link href="/admin/roster" className="mt-2 inline-block text-sm text-[var(--brand)] hover:underline">
              Go to roster →
            </Link>
          </div>
        ) : (
          <ShotTracker
            game={{
              id: game.id,
              opponent: game.opponent,
              home_away: game.home_away,
              status: game.status,
              opp_score: game.opp_score ?? 0,
              team_score: game.team_score,
            }}
            renderedAt={renderedAt}
            teamName={team.name}
            rule={team.three_point_rule}
            players={roster.map((p) => ({
              id: p.id,
              name: `${p.first_name} ${p.last_name}`,
              short: `${p.first_name[0]}. ${p.last_name}`,
              number: p.jersey_number,
            }))}
            initialShots={(shots ?? []).map((s) => ({ ...s, x_ft: Number(s.x_ft), y_ft: Number(s.y_ft) }))}
            initialFreeThrows={freeThrows ?? []}
          />
        )}
      </div>
    </main>
  );
}
