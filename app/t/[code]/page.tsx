import Link from "next/link";
import { ShotChartExplorer } from "@/components/shot-chart-explorer";
import { GameList, Panel } from "@/components/stat-tables";
import { gameOption, getAllPlayers, getFreeThrows, getSeasonGames, getShots, playerOption, record, resolveSeason } from "@/lib/data";
import { pct, perGame, seasonLines, type SeasonLine } from "@/lib/stats";
import { getMembership, playerName, teamOr404, type Player, type Team } from "@/lib/team";

export default async function TeamHome({ params, searchParams }: PageProps<"/t/[code]">) {
  const { code } = await params;
  const base = `/t/${code}`;
  const team = await teamOr404(code);
  const [membership, query] = await Promise.all([getMembership(team.id), searchParams]);
  const notMember = query.notice === "not_member" && !membership;

  const { season } = await resolveSeason(code, team.id, undefined);
  if (!season) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <TeamBanner team={team} seasonLabel={null} recordText="0-0" sub={null} />
        <p className="mt-8 text-center text-zinc-500">No season has been set up yet.</p>
      </main>
    );
  }

  const [games, players, shots, freeThrows] = await Promise.all([
    getSeasonGames(code, season.id),
    getAllPlayers(code, team.id),
    getShots(code, { seasonId: season.id }),
    getFreeThrows(code, { seasonId: season.id }),
  ]);

  const rec = record(games);
  const recent = games
    .filter((g) => g.status !== "scheduled")
    .sort((a, b) => b.game_date.localeCompare(a.game_date))
    .slice(0, 5);
  const upcoming = games.filter((g) => g.status === "scheduled").slice(0, 3);
  const lines = seasonLines(shots, freeThrows);
  const playerById = new Map(players.map((p) => [p.id, p]));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
      {notMember && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          You&apos;re signed in, but you&apos;re not an admin of this team. Ask the team owner for a join link.
        </p>
      )}
      {membership && players.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-zinc-300 px-4 py-3 text-sm dark:border-zinc-700">
          <span>This is your team&apos;s shared page. Add players and games to fill it in.</span>
          <Link href={`${base}/manage`} className="font-semibold text-[var(--brand)] hover:underline dark:text-inherit">
            Set up the team →
          </Link>
        </div>
      )}
      <TeamBanner
        team={team}
        seasonLabel={season.label}
        recordText={rec.text}
        sub={
          rec.n
            ? `Home ${rec.homeW}-${rec.homeL} · Away ${rec.awayW}-${rec.awayL} · ${perGame(rec.pf, rec.n)} PPG · ${perGame(rec.pa, rec.n)} opp PPG`
            : "No finished games yet"
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title="Season heatmap"
          className="lg:col-span-2"
          action={
            <Link href={`${base}/season`} className="font-medium text-[var(--brand)] hover:underline dark:text-inherit">
              Full shot charts →
            </Link>
          }
        >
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

        <div className="space-y-6">
          <Panel title="Recent results">
            <GameList games={recent} empty="No games played yet." base={base} />
          </Panel>
          {upcoming.length > 0 && (
            <Panel title="Upcoming">
              <GameList games={upcoming} empty="" base={base} />
            </Panel>
          )}
          <Panel title="Leaders">
            <Leaders lines={lines} playerById={playerById} base={base} />
          </Panel>
        </div>
      </div>
    </main>
  );
}

function TeamBanner({
  team,
  seasonLabel,
  recordText,
  sub,
}: {
  team: Team;
  seasonLabel: string | null;
  recordText: string;
  sub: string | null;
}) {
  return (
    <section className="overflow-hidden rounded-xl bg-[var(--brand)] text-[var(--brand-text)] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          {team.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary external logo URL
            <img src={team.logo_url} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-white/90 object-contain p-1 sm:h-20 sm:w-20" />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-2)] text-2xl font-black text-[var(--brand)] sm:h-20 sm:w-20">
              {team.name.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            {team.school && <div className="truncate text-sm opacity-80">{team.school}</div>}
            <h1 className="truncate text-2xl font-black tracking-tight sm:text-3xl">
              {team.name} {team.mascot}
            </h1>
            {seasonLabel && <div className="text-sm opacity-80">{seasonLabel} Basketball</div>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-semibold uppercase tracking-widest opacity-80">Overall</div>
          <div className="font-mono text-4xl font-black tabular-nums">{recordText}</div>
        </div>
      </div>
      {sub && <div className="border-t-4 border-[var(--brand-2)] bg-black/15 px-5 py-2 text-xs sm:px-6">{sub}</div>}
    </section>
  );
}

function Leaders({ lines, playerById, base }: { lines: Map<string, SeasonLine>; playerById: Map<string, Player>; base: string }) {
  const rows = [...lines.entries()]
    .map(([id, line]) => ({ player: playerById.get(id), line }))
    .filter((r): r is { player: Player; line: SeasonLine } => Boolean(r.player));
  if (rows.length === 0) return <p className="text-sm text-zinc-500">Leaders appear once stats are logged.</p>;

  const maxGp = Math.max(...rows.map((r) => r.line.gp));
  const top = <T,>(list: T[], score: (r: T) => number) => [...list].sort((a, b) => score(b) - score(a))[0];

  const ppg = top(rows, (r) => r.line.pts / Math.max(r.line.gp, 1));
  // Percentage leaders need a minimum number of attempts to qualify
  const fgPool = rows.filter((r) => r.line.fga >= Math.max(5, maxGp * 2));
  const fg = fgPool.length ? top(fgPool, (r) => r.line.fgm / r.line.fga) : undefined;
  const threes = top(rows, (r) => r.line.fg3m);
  const ftPool = rows.filter((r) => r.line.fta >= Math.max(3, maxGp));
  const ft = ftPool.length ? top(ftPool, (r) => r.line.ftm / r.line.fta) : undefined;

  const items = [
    ppg && { label: "Points per game", r: ppg, value: perGame(ppg.line.pts, ppg.line.gp) },
    fg && { label: "Field goal %", r: fg, value: `${pct(fg.line.fgm, fg.line.fga)}%` },
    threes && threes.line.fg3m > 0 && { label: "3-pointers made", r: threes, value: String(threes.line.fg3m) },
    ft && { label: "Free throw %", r: ft, value: `${pct(ft.line.ftm, ft.line.fta)}%` },
  ].filter(Boolean) as { label: string; r: { player: Player; line: SeasonLine }; value: string }[];

  return (
    <ul className="-mx-4 -my-2 divide-y divide-zinc-100 dark:divide-zinc-800">
      {items.map(({ label, r, value }) => (
        <li key={label}>
          <Link href={`${base}/players/${r.player.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-900">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--brand)] font-mono text-lg font-black text-[var(--brand-text)]">
              {r.player.jersey_number ?? "–"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</span>
              <span className="block truncate font-semibold">{playerName(r.player)}</span>
            </span>
            <span className="font-mono text-xl font-black tabular-nums">{value}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
