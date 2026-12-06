import "server-only";

import { cache } from "react";
import { createShareClient } from "@/lib/supabase/server";
import { playerName, type Game, type Player, type Season } from "@/lib/team";
import type { ChartShot } from "@/components/shot-chart-explorer";

// Read helpers for a team's shared pages (/t/[code]/…). Everything here
// reads as a visitor holding the share link: RLS returns only that team's
// rows, so these pages work signed out. Every helper takes the share code.

/** PostgREST returns at most 1,000 rows per request (supabase/config.jsonc max_rows). */
const PAGE = 1000;

async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export const getSeasons = cache(async (code: string, teamId: string): Promise<Season[]> => {
  const supabase = await createShareClient(code);
  const { data, error } = await supabase
    .from("seasons")
    .select("*")
    .eq("team_id", teamId)
    .order("label", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

/** The season named in ?season=, else the current one. */
export async function resolveSeason(code: string, teamId: string, seasonParam: string | string[] | undefined) {
  const seasons = await getSeasons(code, teamId);
  const wanted = typeof seasonParam === "string" ? seasons.find((s) => s.id === seasonParam) : undefined;
  const season: Season | null = wanted ?? seasons.find((s) => s.is_current) ?? seasons[0] ?? null;
  return { seasons, season };
}

export const getSeasonGames = cache(async (code: string, seasonId: string): Promise<Game[]> => {
  const supabase = await createShareClient(code);
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .eq("season_id", seasonId)
    .order("game_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
});

/** Every player on the team, active or not (old box scores still need their names). */
export const getAllPlayers = cache(async (code: string, teamId: string): Promise<Player[]> => {
  const supabase = await createShareClient(code);
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .eq("team_id", teamId)
    .order("jersey_number", { ascending: true, nullsFirst: false })
    .order("last_name");
  if (error) throw new Error(error.message);
  return data ?? [];
});

export type ShotRow = ChartShot;
export type FreeThrowRow = { id: string; player_id: string; game_id: string; made: boolean; period: number };

type Scope = { seasonId: string; playerId?: string } | { gameId: string; playerId?: string };

/** Shots for a season or a single game, optionally for one player. */
export async function getShots(code: string, scope: Scope): Promise<ShotRow[]> {
  const supabase = await createShareClient(code);
  const rows = await fetchAll((from, to) => {
    let q = supabase.from("shots").select("id, player_id, game_id, x_ft, y_ft, made, is_three, period, games!inner(season_id)");
    q = "gameId" in scope ? q.eq("game_id", scope.gameId) : q.eq("games.season_id", scope.seasonId);
    if (scope.playerId) q = q.eq("player_id", scope.playerId);
    return q.order("created_at").order("id").range(from, to);
  });
  return rows.map((s) => ({
    id: s.id,
    player_id: s.player_id,
    game_id: s.game_id,
    x: Number(s.x_ft),
    y: Number(s.y_ft),
    made: s.made,
    is_three: s.is_three,
    period: s.period,
  }));
}

export async function getFreeThrows(code: string, scope: Scope): Promise<FreeThrowRow[]> {
  const supabase = await createShareClient(code);
  const rows = await fetchAll((from, to) => {
    let q = supabase.from("free_throws").select("id, player_id, game_id, made, period, games!inner(season_id)");
    q = "gameId" in scope ? q.eq("game_id", scope.gameId) : q.eq("games.season_id", scope.seasonId);
    if (scope.playerId) q = q.eq("player_id", scope.playerId);
    return q.order("created_at").order("id").range(from, to);
  });
  return rows.map(({ id, player_id, game_id, made, period }) => ({ id, player_id, game_id, made, period }));
}

// ---------- Labels for filter menus ----------

export function playerOption(p: Pick<Player, "id" | "first_name" | "last_name" | "jersey_number">) {
  return { id: p.id, label: `${p.jersey_number != null ? `#${p.jersey_number} ` : ""}${playerName(p)}` };
}

export function gameOption(g: Pick<Game, "id" | "opponent" | "game_date" | "home_away">) {
  const [, m, d] = g.game_date.split("-").map(Number);
  return { id: g.id, label: `${m}/${d} ${g.home_away === "away" ? "@" : "vs"} ${g.opponent}` };
}

/** Wins, losses and ties from finished games that have both scores. */
export function record(games: Pick<Game, "status" | "team_score" | "opp_score" | "home_away">[]) {
  const r = { w: 0, l: 0, t: 0, homeW: 0, homeL: 0, awayW: 0, awayL: 0, pf: 0, pa: 0, n: 0 };
  for (const g of games) {
    if (g.status !== "final" || g.team_score == null || g.opp_score == null) continue;
    r.n++;
    r.pf += g.team_score;
    r.pa += g.opp_score;
    const win = g.team_score > g.opp_score;
    const loss = g.team_score < g.opp_score;
    if (win) r.w++;
    else if (loss) r.l++;
    else r.t++;
    if (g.home_away === "home") {
      if (win) r.homeW++;
      if (loss) r.homeL++;
    } else if (g.home_away === "away") {
      if (win) r.awayW++;
      if (loss) r.awayL++;
    }
  }
  return { ...r, text: `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}` };
}
