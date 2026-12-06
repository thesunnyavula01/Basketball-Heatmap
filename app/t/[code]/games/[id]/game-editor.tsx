import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Team } from "@/lib/team";
import { ShotTracker } from "./shot-tracker";

/** Server clock at render time (read after the request-time data, so it is per request). */
async function renderTime() {
  return Date.now();
}

/**
 * Edit mode of a game page (`?edit=1`), for the team's admins: the court
 * becomes the live shot tracker. Reads and writes use the admin's own
 * session, so RLS checks membership on every change.
 */
export async function GameEditor({
  code,
  team,
  gameId,
  seasonLabel,
}: {
  code: string;
  team: Team;
  gameId: string;
  seasonLabel: string;
}) {
  const base = `/t/${code}`;
  const supabase = await createClient();
  const { data: game } = await supabase.from("games").select("*").eq("id", gameId).maybeSingle();
  if (!game) notFound();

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
      .eq("game_id", gameId)
      .order("created_at"),
    supabase
      .from("free_throws")
      .select("id, player_id, made, period, created_at")
      .eq("game_id", gameId)
      .order("created_at"),
  ]);

  // Show active players, plus any inactive player who already has stats in this game
  const withStats = new Set([...(shots ?? []), ...(freeThrows ?? [])].map((r) => r.player_id));
  const roster = (players ?? []).filter((p) => p.active || withStats.has(p.id));
  const viewHref = `${base}/games/${gameId}`;

  return (
    <main className="flex-1 bg-zinc-100 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl px-3 py-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-3">
            <Link
              href={viewHref}
              className="rounded-md bg-zinc-900 px-3 py-1.5 font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
            >
              ✓ Done editing
            </Link>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Edit mode
            </span>
          </span>
          <span className="flex items-center gap-3 text-zinc-500">
            <Link href={`${base}/manage/games/${gameId}`} className="hover:underline">
              Game details
            </Link>
            <Link href={`${base}/manage/games?season=${game.season_id}`} className="hover:underline">
              All games
            </Link>
            <span>{seasonLabel}</span>
          </span>
        </div>
        {roster.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="font-medium">Add players to the roster before tracking shots.</p>
            <Link href={`${base}/manage/roster`} className="mt-2 inline-block text-sm text-[var(--brand)] hover:underline">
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
            teamId={team.id}
            editHref={`${viewHref}?edit=1`}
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
