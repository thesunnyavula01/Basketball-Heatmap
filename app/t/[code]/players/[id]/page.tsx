import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { formatGameDate, gameResult } from "@/components/game-status";
import { SeasonSelect } from "@/components/season-select";
import { ShotChartExplorer } from "@/components/shot-chart-explorer";
import { Panel, StatTile } from "@/components/stat-tables";
import { gameOption, getFreeThrows, getSeasonGames, getShots, resolveSeason } from "@/lib/data";
import { createShareClient } from "@/lib/supabase/server";
import { emptyLine, linesBy, pct, perGame } from "@/lib/stats";
import { formatHeight, gradeLabel, playerName, teamOr404 } from "@/lib/team";

const getPlayer = cache(async (code: string, id: string) => {
  const supabase = await createShareClient(code);
  // An id that isn't a UUID makes Postgres error; treat it as not found
  const { data } = await supabase.from("players").select("*").eq("id", id).maybeSingle();
  return data;
});

export async function generateMetadata({ params }: PageProps<"/t/[code]/players/[id]">) {
  const { code, id } = await params;
  const player = await getPlayer(code, id);
  return { title: player ? `${playerName(player)} · Shot Chart` : "Player · Shot Chart" };
}

export default async function PlayerPage({ params, searchParams }: PageProps<"/t/[code]/players/[id]">) {
  const { code, id } = await params;
  const base = `/t/${code}`;
  const [player, team] = await Promise.all([getPlayer(code, id), teamOr404(code)]);
  if (!player || player.team_id !== team.id) notFound();

  const { seasons, season } = await resolveSeason(code, team.id, (await searchParams).season);
  const [games, shots, freeThrows] = season
    ? await Promise.all([
        getSeasonGames(code, season.id),
        getShots(code, { seasonId: season.id, playerId: player.id }),
        getFreeThrows(code, { seasonId: season.id, playerId: player.id }),
      ])
    : [[], [], []];

  const byGame = linesBy(shots, freeThrows, (r) => r.game_id);
  const total = emptyLine();
  for (const l of byGame.values()) {
    for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += l[k];
  }
  const gp = byGame.size;
  const log = games.filter((g) => byGame.has(g.id)).reverse();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
      <Link href={`${base}/players`} className="text-sm text-zinc-500 hover:underline">
        ← Roster
      </Link>

      {/* Profile card */}
      <section className="overflow-hidden rounded-xl bg-[var(--brand)] text-[var(--brand-text)] shadow-sm">
        <div className="flex flex-wrap items-center gap-5 px-5 py-5 sm:px-6">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-2)] font-mono text-4xl font-black text-[var(--brand)]">
            {player.jersey_number ?? "–"}
          </div>
          <div className="min-w-0 flex-1 basis-48">
            <div className="text-sm opacity-80">
              {team.name} {team.mascot}
            </div>
            <h1 className="break-words text-3xl font-black tracking-tight">{playerName(player)}</h1>
            <div className="mt-1 flex flex-wrap gap-x-4 text-sm opacity-90">
              <span>
                <span className="opacity-70">Pos</span> {player.position ?? "—"}
              </span>
              <span>
                <span className="opacity-70">Class</span> {gradeLabel(player.grade)}
              </span>
              <span>
                <span className="opacity-70">Ht</span> {formatHeight(player.height_inches)}
              </span>
              {!player.active && <span className="rounded bg-black/25 px-1.5 text-xs font-semibold uppercase">Inactive</span>}
            </div>
          </div>
          {season && (
            <div className="rounded-lg bg-white p-1 text-zinc-900">
              <SeasonSelect seasons={seasons.map((s) => ({ id: s.id, label: s.label }))} current={season.id} />
              {seasons.length < 2 && <span className="px-2 text-sm font-semibold">{season.label}</span>}
            </div>
          )}
        </div>
      </section>

      <Panel title={`${season?.label ?? ""} season averages`}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <StatTile label="GP" value={String(gp)} sub="games with a logged attempt" />
          <StatTile label="PPG" value={perGame(total.pts, gp)} sub={`${total.pts} pts`} />
          <StatTile label="FG%" value={pct(total.fgm, total.fga)} sub={`${total.fgm}-${total.fga}`} />
          <StatTile label="3P%" value={pct(total.fg3m, total.fg3a)} sub={`${total.fg3m}-${total.fg3a}`} />
          <StatTile label="FT%" value={pct(total.ftm, total.fta)} sub={`${total.ftm}-${total.fta}`} />
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Shot chart" className="lg:col-span-3">
          <ShotChartExplorer
            shots={shots}
            rule={team.three_point_rule}
            games={games.map(gameOption)}
            emptyText="No shots logged for this player yet."
            exportTitle={`${player.jersey_number != null ? `#${player.jersey_number} ` : ""}${playerName(player)}${season ? ` · ${season.label}` : ""}`}
          />
        </Panel>

        <Panel title="Game log" className="lg:col-span-2">
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead className="bg-[var(--brand)] text-[11px] uppercase tracking-wide text-[var(--brand-text)]">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Game</th>
                  <th className="px-2 py-2 text-right font-semibold">FG</th>
                  <th className="px-2 py-2 text-right font-semibold">3PT</th>
                  <th className="px-2 py-2 text-right font-semibold">FT</th>
                  <th className="px-3 py-2 text-right font-semibold">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 font-mono tabular-nums dark:divide-zinc-800">
                {log.map((g, i) => {
                  const l = byGame.get(g.id)!;
                  const result = gameResult(g);
                  return (
                    <tr key={g.id} className={i % 2 ? "bg-zinc-50 dark:bg-zinc-900/50" : ""}>
                      <td className="px-3 py-2 font-sans">
                        <Link href={`${base}/games/${g.id}`} className="hover:underline">
                          <span className="block text-xs text-zinc-500">
                            {formatGameDate(g.game_date)}
                            {result && g.status === "final" && (
                              <span className={`ml-1.5 font-semibold ${result.wl === "W" ? "text-emerald-600" : result.wl === "L" ? "text-red-600" : ""}`}>
                                {result.text}
                              </span>
                            )}
                            {g.status === "live" && <span className="ml-1.5 font-semibold text-red-600">LIVE</span>}
                          </span>
                          <span className="block font-semibold">
                            {g.home_away === "away" ? "@" : "vs"} {g.opponent}
                          </span>
                        </Link>
                      </td>
                      <td className="px-2 py-2 text-right">{l.fgm}-{l.fga}</td>
                      <td className="px-2 py-2 text-right">{l.fg3m}-{l.fg3a}</td>
                      <td className="px-2 py-2 text-right">{l.ftm}-{l.fta}</td>
                      <td className="px-3 py-2 text-right font-bold">{l.pts}</td>
                    </tr>
                  );
                })}
                {log.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center font-sans text-zinc-500">
                      No games with logged stats yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </main>
  );
}
