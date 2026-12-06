import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/team";
import { formatGameDate, gameResult, StatusBadge } from "@/components/game-status";
import { setGameStatus } from "./actions";
import { GameForm } from "./game-form";

export const metadata = { title: "Games · Shot Chart" };

export default async function GamesPage({ params, searchParams }: PageProps<"/t/[code]/manage/games">) {
  const { code } = await params;
  const { team } = await requireMember(code, `/t/${code}/manage/games`);
  const base = `/t/${code}`;

  const supabase = await createClient();
  const { data: seasonRows } = await supabase.from("seasons").select("*").eq("team_id", team.id).order("label", { ascending: false });
  const seasons = seasonRows ?? [];
  const query = await searchParams;
  const season = seasons.find((s) => s.id === query.season) ?? seasons.find((s) => s.is_current) ?? seasons[0];
  if (!season) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="font-medium">Add a season first.</p>
        <Link href={`${base}/manage/team`} className="mt-2 inline-block text-sm text-[var(--brand)] hover:underline">
          Go to seasons →
        </Link>
      </div>
    );
  }

  const [{ data: games }, { data: shotRows }] = await Promise.all([
    supabase.from("games").select("*").eq("season_id", season.id).order("game_date"),
    supabase.from("shots").select("game_id, games!inner(season_id)").eq("games.season_id", season.id),
  ]);
  const shotsByGame = new Map<string, number>();
  (shotRows ?? []).forEach((s) => shotsByGame.set(s.game_id, (shotsByGame.get(s.game_id) ?? 0) + 1));

  const finals = (games ?? []).map(gameResult).filter(Boolean);
  const wins = finals.filter((r) => r!.wl === "W").length;
  const losses = finals.filter((r) => r!.wl === "L").length;

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Games</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {season.label} · {wins}-{losses}
          </p>
        </div>
        {seasons.length > 1 && (
          <nav className="flex flex-wrap gap-1 text-sm">
            {seasons.map((s) => (
              <Link
                key={s.id}
                href={`${base}/manage/games?season=${s.id}`}
                className={`rounded-md px-3 py-1.5 font-medium ${
                  s.id === season.id
                    ? "bg-[var(--brand)] text-[var(--brand-text)]"
                    : "hover:bg-zinc-100 dark:hover:bg-zinc-900"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        )}
      </section>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-3 font-semibold">Add a game to {season.label}</h2>
        <GameForm code={code} seasonId={season.id} />
      </section>

      <section>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Opponent</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Result</th>
                <th className="px-4 py-2">Shots</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {(games ?? []).map((g) => {
                const result = gameResult(g);
                return (
                  <tr key={g.id}>
                    <td className="whitespace-nowrap px-4 py-2">{formatGameDate(g.game_date)}</td>
                    <td className="px-4 py-2 font-medium">
                      {g.home_away === "away" ? "@ " : g.home_away === "neutral" ? "vs " : "vs "}
                      {g.opponent}
                    </td>
                    <td className="px-4 py-2">
                      <StatusBadge status={g.status} />
                    </td>
                    <td className="px-4 py-2 font-mono">
                      {result ? (
                        <span className={result.wl === "W" ? "text-emerald-600" : result.wl === "L" ? "text-red-600" : ""}>
                          {result.text}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2">{shotsByGame.get(g.id) ?? 0}</td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-3 whitespace-nowrap">
                        {g.status === "scheduled" && (
                          <form action={setGameStatus}>
                            <input type="hidden" name="code" value={code} />
                            <input type="hidden" name="game_id" value={g.id} />
                            <input type="hidden" name="status" value="live" />
                            <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">
                              Go live
                            </button>
                          </form>
                        )}
                        {g.status === "live" && (
                          <form action={setGameStatus}>
                            <input type="hidden" name="code" value={code} />
                            <input type="hidden" name="game_id" value={g.id} />
                            <input type="hidden" name="status" value="final" />
                            <button type="submit" className="text-xs font-semibold hover:underline">
                              Mark final
                            </button>
                          </form>
                        )}
                        <Link href={`${base}/games/${g.id}`} className="text-xs font-medium text-[var(--brand)] hover:underline">
                          View
                        </Link>
                        <Link href={`${base}/games/${g.id}?edit=1`} className="text-xs font-semibold text-[var(--brand)] hover:underline">
                          {g.status === "final" ? "Edit shots" : "Track shots"}
                        </Link>
                        <Link href={`${base}/manage/games/${g.id}`} className="text-xs font-medium text-[var(--brand)] hover:underline">
                          Details
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {(games ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                    No games in {season.label} yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
