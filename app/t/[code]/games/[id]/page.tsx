import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { formatGameDate, gameResult, StatusBadge } from "@/components/game-status";
import { LiveRefresh } from "@/components/live-refresh";
import { ShotChartExplorer } from "@/components/shot-chart-explorer";
import { BoxScoreTable, Panel } from "@/components/stat-tables";
import { getAllPlayers, getFreeThrows, getShots, playerOption } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";
import { createShareClient } from "@/lib/supabase/server";
import { boxScore, linesBy, periodLabel } from "@/lib/stats";
import { getMembership, teamDisplayName, teamOr404 } from "@/lib/team";
import { GameEditor } from "./game-editor";

const getGame = cache(async (code: string, id: string) => {
  const supabase = await createShareClient(code);
  // An id that isn't a UUID makes Postgres error; treat it as not found
  const { data } = await supabase.from("games").select("*, seasons!inner(id, label)").eq("id", id).maybeSingle();
  return data;
});

export async function generateMetadata({ params }: PageProps<"/t/[code]/games/[id]">) {
  const { code, id } = await params;
  const game = await getGame(code, id);
  return { title: game ? `${game.home_away === "away" ? "@" : "vs"} ${game.opponent} · Shot Chart` : "Game · Shot Chart" };
}

export default async function GamePage({ params, searchParams }: PageProps<"/t/[code]/games/[id]">) {
  const { code, id } = await params;
  const base = `/t/${code}`;
  const [game, team, query] = await Promise.all([getGame(code, id), teamOr404(code), searchParams]);
  if (!game || game.team_id !== team.id) notFound();
  const membership = await getMembership(team.id);
  const here = `${base}/games/${game.id}`;

  // Edit mode: the same page becomes the shot tracker for the team's admins
  if (query.edit === "1") {
    if (membership) {
      return <GameEditor code={code} team={team} gameId={game.id} seasonLabel={game.seasons.label} />;
    }
    if (!(await getCurrentUser())) redirect(`/login?next=${encodeURIComponent(`${here}?edit=1`)}`);
    redirect(here);
  }

  const [players, shots, freeThrows] = await Promise.all([
    getAllPlayers(code, team.id),
    getShots(code, { gameId: game.id }),
    getFreeThrows(code, { gameId: game.id }),
  ]);

  const { byPlayer, total } = boxScore(shots, freeThrows);
  const rows = players.filter((p) => byPlayer.has(p.id)).map((p) => ({ player: p, line: byPlayer.get(p.id)! }));
  const byPeriod = linesBy(shots, freeThrows, (r) => r.period);
  const periods = [...new Set([1, 2, 3, 4, ...byPeriod.keys()])].sort((a, b) => a - b);

  const result = gameResult(game);
  const teamName = teamDisplayName(team);
  const teamScore = game.team_score ?? (game.status === "scheduled" ? null : total.pts);
  const oppScore = game.opp_score ?? (game.status === "scheduled" ? null : 0);
  const won = game.status === "final" && result?.wl === "W";
  const lost = game.status === "final" && result?.wl === "L";
  // List the home team second, like a scoreboard
  const sides = [
    { name: teamName, score: teamScore, bold: won, ours: true },
    { name: game.opponent, score: oppScore, bold: lost, ours: false },
  ];
  if (game.home_away === "home") sides.reverse();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`${base}/season?season=${game.seasons.id}`} className="text-sm text-zinc-500 hover:underline">
          ← {game.seasons.label} season
        </Link>
        {membership && (
          <div className="flex items-center gap-2">
            <Link
              href={`${base}/manage/games/${game.id}`}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Game details
            </Link>
            <Link
              href={`${here}?edit=1`}
              className="rounded-md bg-[var(--brand)] px-3 py-1.5 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90"
            >
              {game.status === "final" ? "Edit shots" : "Track shots"}
            </Link>
          </div>
        )}
      </div>

      {/* Score header */}
      <section className="overflow-hidden rounded-xl bg-[var(--brand)] text-[var(--brand-text)] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-5 py-2 text-xs sm:px-6">
          <span>
            {formatGameDate(game.game_date)} · {game.home_away === "home" ? "Home" : game.home_away === "away" ? "Away" : "Neutral"}
            {game.location ? ` · ${game.location}` : ""}
          </span>
          <span className="flex items-center gap-3">
            {game.status === "live" && <LiveRefresh gameId={game.id} />}
            <StatusBadge status={game.status} />
          </span>
        </div>
        <div className="divide-y divide-white/15 px-5 sm:px-6">
          {sides.map((s) => (
            <div key={s.ours ? "us" : "them"} className="flex items-center justify-between gap-4 py-3">
              <span className={`truncate text-xl sm:text-2xl ${s.bold ? "font-black" : "font-semibold opacity-90"}`}>
                {s.name}
                {s.bold && <span className="ml-2 text-sm">◀</span>}
              </span>
              <span className={`font-mono text-3xl tabular-nums sm:text-4xl ${s.bold ? "font-black" : "font-semibold opacity-90"}`}>
                {s.score ?? "–"}
              </span>
            </div>
          ))}
        </div>
        {(shots.length > 0 || freeThrows.length > 0) && (
          <div className="overflow-x-auto border-t-4 border-[var(--brand-2)] bg-black/15">
            <table className="w-full text-center font-mono text-xs tabular-nums">
              <thead>
                <tr className="opacity-80">
                  <th className="px-3 py-1.5 text-left font-sans font-semibold">Logged pts</th>
                  {periods.map((p) => (
                    <th key={p} className="px-2 py-1.5 font-semibold">
                      {periodLabel(p)}
                    </th>
                  ))}
                  <th className="px-3 py-1.5 font-semibold">T</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-3 pb-1.5 text-left font-sans">{team.name}</td>
                  {periods.map((p) => (
                    <td key={p} className="px-2 pb-1.5">
                      {byPeriod.get(p)?.pts ?? 0}
                    </td>
                  ))}
                  <td className="px-3 pb-1.5 font-bold">{total.pts}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Box score" className="lg:col-span-3">
          <BoxScoreTable rows={rows} total={total} base={base} />
        </Panel>
        <Panel title="Team shot chart" className="lg:col-span-2">
          <ShotChartExplorer
            shots={shots}
            rule={team.three_point_rule}
            players={players.map(playerOption)}
            exportTitle={`${team.name} ${game.home_away === "away" ? "@" : "vs"} ${game.opponent} · ${formatGameDate(game.game_date)}`}
            emptyText={game.status === "scheduled" ? "This game hasn't started yet." : "No shots logged for this game."}
          />
        </Panel>
      </div>
    </main>
  );
}
