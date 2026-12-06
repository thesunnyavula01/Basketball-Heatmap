import { NoTeam } from "@/components/no-team";
import { SeasonSelect } from "@/components/season-select";
import { ShotChartExplorer } from "@/components/shot-chart-explorer";
import { GameList, Panel, SeasonStatsTable } from "@/components/stat-tables";
import { gameOption, getAllPlayers, getFreeThrows, getSeasonGames, getShots, playerOption, record, resolveSeason } from "@/lib/data";
import { seasonLines } from "@/lib/stats";
import { getTeam, type Player } from "@/lib/team";

export const metadata = { title: "Season shot charts · Shot Chart" };

export default async function SeasonPage({ searchParams }: PageProps<"/season">) {
  const team = await getTeam();
  if (!team) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12">
        <NoTeam />
      </main>
    );
  }

  const { seasons, season } = await resolveSeason(team.id, (await searchParams).season);
  if (!season) {
    return <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 text-center text-zinc-500">No season has been set up yet.</main>;
  }

  const [games, players, shots, freeThrows] = await Promise.all([
    getSeasonGames(season.id),
    getAllPlayers(team.id),
    getShots({ seasonId: season.id }),
    getFreeThrows({ seasonId: season.id }),
  ]);

  const lines = seasonLines(shots, freeThrows);
  const rows = players
    .filter((p) => lines.has(p.id))
    .map((p) => ({ player: p as Player, line: lines.get(p.id)! }))
    .sort((a, b) => b.line.pts / Math.max(b.line.gp, 1) - a.line.pts / Math.max(a.line.gp, 1));
  const rec = record(games);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">
            {team.name} {team.mascot} · {season.label}
          </h1>
          <p className="text-sm text-zinc-500">
            {rec.text} overall · {shots.length} field-goal attempts logged in {new Set(shots.map((s) => s.game_id)).size} games
          </p>
        </div>
        <SeasonSelect seasons={seasons.map((s) => ({ id: s.id, label: s.label }))} current={season.id} />
      </div>

      <Panel title="Team shot chart & heatmap">
        <ShotChartExplorer
          shots={shots}
          rule={team.three_point_rule}
          players={players.map(playerOption)}
          games={games.map(gameOption)}
          defaultView="zones"
          emptyText="No shots logged this season yet."
          exportTitle={`${team.name}${team.mascot ? ` ${team.mascot}` : ""} · ${season.label}`}
        />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Season stats" className="lg:col-span-2">
          <SeasonStatsTable rows={rows} />
          <p className="mt-3 text-xs text-zinc-500">GP counts games with at least one logged shot or free throw.</p>
        </Panel>
        <Panel title="Schedule & results">
          <GameList games={games} empty="No games on the schedule yet." />
        </Panel>
      </div>
    </main>
  );
}
