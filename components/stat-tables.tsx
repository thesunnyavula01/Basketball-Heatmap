import Link from "next/link";
import type { ReactNode } from "react";
import { formatGameDate, gameResult, StatusBadge } from "@/components/game-status";
import { pct, perGame, type SeasonLine, type StatLine } from "@/lib/stats";
import { playerName, type Game, type Player } from "@/lib/team";

const th = "px-2 py-2 text-right font-semibold";
const td = "px-2 py-2 text-right";

/** Section card with a team-colored title bar, MaxPreps style. */
export function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950 ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--brand)] px-4 py-2.5">
        <h2 className="text-sm font-extrabold uppercase tracking-wide">{title}</h2>
        {action && <div className="text-sm">{action}</div>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function PlayerCell({ p, base }: { p: Pick<Player, "id" | "first_name" | "last_name" | "jersey_number">; base: string }) {
  return (
    <td className="whitespace-nowrap px-3 py-2 text-left">
      <span className="mr-2 inline-block w-6 text-right font-mono text-xs text-zinc-500">{p.jersey_number ?? ""}</span>
      <Link href={`${base}/players/${p.id}`} className="font-semibold text-[var(--brand)] hover:underline dark:text-inherit">
        {playerName(p)}
      </Link>
    </td>
  );
}

/** Per-player box score for one game, with a team total row. `base` is the team's "/t/<code>". */
export function BoxScoreTable({ rows, total, base }: { rows: { player: Player; line: StatLine }[]; total: StatLine; base: string }) {
  return (
    <div className="-mx-4 overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-[var(--brand)] text-[11px] uppercase tracking-wide text-[var(--brand-text)]">
          <tr>
            <th className="px-3 py-2 text-left font-semibold">Player</th>
            <th className={th}>FG</th>
            <th className={th}>FG%</th>
            <th className={th}>3PT</th>
            <th className={th}>3P%</th>
            <th className={th}>FT</th>
            <th className={th}>FT%</th>
            <th className={`${th} pr-4`}>PTS</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 font-mono tabular-nums dark:divide-zinc-800">
          {rows.map(({ player, line: l }, i) => (
            <tr key={player.id} className={i % 2 ? "bg-zinc-50 dark:bg-zinc-900/50" : ""}>
              <PlayerCell p={player} base={base} />
              <td className={td}>{l.fgm}-{l.fga}</td>
              <td className={td}>{pct(l.fgm, l.fga)}</td>
              <td className={td}>{l.fg3m}-{l.fg3a}</td>
              <td className={td}>{pct(l.fg3m, l.fg3a)}</td>
              <td className={td}>{l.ftm}-{l.fta}</td>
              <td className={td}>{pct(l.ftm, l.fta)}</td>
              <td className={`${td} pr-4 font-bold`}>{l.pts}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="px-3 py-6 text-center font-sans text-zinc-500">
                No stats logged for this game yet.
              </td>
            </tr>
          )}
          <tr className="border-t-2 border-zinc-300 font-bold dark:border-zinc-700">
            <td className="px-3 py-2 text-left font-sans">Team</td>
            <td className={td}>{total.fgm}-{total.fga}</td>
            <td className={td}>{pct(total.fgm, total.fga)}</td>
            <td className={td}>{total.fg3m}-{total.fg3a}</td>
            <td className={td}>{pct(total.fg3m, total.fg3a)}</td>
            <td className={td}>{total.ftm}-{total.fta}</td>
            <td className={td}>{pct(total.ftm, total.fta)}</td>
            <td className={`${td} pr-4`}>{total.pts}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Season totals and per-game averages per player. */
export function SeasonStatsTable({ rows, base }: { rows: { player: Player; line: SeasonLine }[]; base: string }) {
  return (
    <div className="-mx-4 overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-[var(--brand)] text-[11px] uppercase tracking-wide text-[var(--brand-text)]">
          <tr>
            <th className="px-3 py-2 text-left font-semibold">Player</th>
            <th className={th} title="Games with a logged attempt">GP</th>
            <th className={th}>PPG</th>
            <th className={th}>PTS</th>
            <th className={th}>FG</th>
            <th className={th}>FG%</th>
            <th className={th}>3PT</th>
            <th className={th}>3P%</th>
            <th className={th}>FT</th>
            <th className={`${th} pr-4`}>FT%</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 font-mono tabular-nums dark:divide-zinc-800">
          {rows.map(({ player, line: l }, i) => (
            <tr key={player.id} className={i % 2 ? "bg-zinc-50 dark:bg-zinc-900/50" : ""}>
              <PlayerCell p={player} base={base} />
              <td className={td}>{l.gp}</td>
              <td className={`${td} font-bold`}>{perGame(l.pts, l.gp)}</td>
              <td className={td}>{l.pts}</td>
              <td className={td}>{l.fgm}-{l.fga}</td>
              <td className={td}>{pct(l.fgm, l.fga)}</td>
              <td className={td}>{l.fg3m}-{l.fg3a}</td>
              <td className={td}>{pct(l.fg3m, l.fg3a)}</td>
              <td className={td}>{l.ftm}-{l.fta}</td>
              <td className={`${td} pr-4`}>{pct(l.ftm, l.fta)}</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={10} className="px-3 py-6 text-center font-sans text-zinc-500">
                No stats logged this season yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Compact schedule/results list; every row links to the game page. */
export function GameList({ games, empty, base }: { games: Game[]; empty: string; base: string }) {
  if (games.length === 0) return <p className="text-sm text-zinc-500">{empty}</p>;
  return (
    <ul className="-mx-4 -my-2 divide-y divide-zinc-100 dark:divide-zinc-800">
      {games.map((g) => {
        const result = gameResult(g);
        return (
          <li key={g.id}>
            <Link href={`${base}/games/${g.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-900">
              <span className="min-w-0">
                <span className="block text-xs text-zinc-500">{formatGameDate(g.game_date)}</span>
                <span className="block truncate font-semibold">
                  <span className="mr-1 font-normal text-zinc-500">{g.home_away === "away" ? "@" : "vs"}</span>
                  {g.opponent}
                </span>
              </span>
              <span className="shrink-0 text-right">
                {g.status === "live" ? (
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-sm">
                      {g.team_score ?? 0}-{g.opp_score ?? 0}
                    </span>
                    <StatusBadge status="live" />
                  </span>
                ) : result && g.status === "final" ? (
                  <span className="font-mono text-sm font-bold">
                    <span className={result.wl === "W" ? "text-emerald-600" : result.wl === "L" ? "text-red-600" : ""}>{result.wl}</span>{" "}
                    {g.team_score}-{g.opp_score}
                  </span>
                ) : (
                  <StatusBadge status={g.status} />
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** A big number with a caption, for averages and records. */
export function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-zinc-50 px-3 py-2.5 text-center dark:bg-zinc-900">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</div>
      <div className="font-mono text-2xl font-black tabular-nums">{value}</div>
      {sub && <div className="font-mono text-xs text-zinc-500">{sub}</div>}
    </div>
  );
}
