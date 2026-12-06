"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbError, optionalInt, optionalText, text } from "@/lib/form-data";
import type { FormState } from "@/components/form";
import type { Database } from "@/types/database";

type Status = Database["public"]["Enums"]["game_status"];
type HomeAway = Database["public"]["Enums"]["home_away"];
const STATUSES: Status[] = ["scheduled", "live", "final"];
const SITES: HomeAway[] = ["home", "away", "neutral"];

export async function saveGame(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("/admin/games");

  const gameId = optionalText(fd, "game_id");
  const seasonId = text(fd, "season_id");
  const teamScore = optionalInt(fd, "team_score");
  const oppScore = optionalInt(fd, "opp_score");
  const status = (optionalText(fd, "status") ?? "scheduled") as Status;
  const homeAway = text(fd, "home_away") as HomeAway;

  const values = {
    season_id: seasonId,
    opponent: text(fd, "opponent"),
    game_date: text(fd, "game_date"),
    home_away: homeAway,
    location: optionalText(fd, "location"),
    status,
    team_score: teamScore,
    opp_score: oppScore,
  };

  if (!values.opponent) return { error: "Opponent is required." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.game_date)) return { error: "Pick a date." };
  if (!SITES.includes(homeAway)) return { error: "Pick home, away or neutral." };
  if (!STATUSES.includes(status)) return { error: "Pick a status." };
  for (const s of [teamScore, oppScore]) {
    if (s !== null && (Number.isNaN(s) || s < 0 || s > 300)) return { error: "Scores must be whole numbers." };
  }

  const supabase = await createClient();

  if (gameId) {
    const { error } = await supabase.from("games").update(values).eq("id", gameId);
    if (error) return { error: dbError(error) };
    revalidatePath("/admin/games");
    redirect(`/admin/games?season=${seasonId}`);
  }

  const { error } = await supabase.from("games").insert(values);
  if (error) return { error: dbError(error) };
  revalidatePath("/admin/games");
  return { message: `Added ${homeAway === "away" ? "@" : "vs"} ${values.opponent}.` };
}

export async function setGameStatus(fd: FormData) {
  await requireStaff("/admin/games");
  const status = text(fd, "status") as Status;
  if (!STATUSES.includes(status)) return;
  const supabase = await createClient();
  await supabase.from("games").update({ status }).eq("id", text(fd, "game_id"));
  revalidatePath("/admin/games");
}

export async function deleteGame(fd: FormData) {
  await requireStaff("/admin/games");
  const supabase = await createClient();
  // Cascades to the game's shots and free throws; the UI confirms first.
  await supabase.from("games").delete().eq("id", text(fd, "game_id"));
  revalidatePath("/admin/games");
  redirect(`/admin/games?season=${text(fd, "season_id")}`);
}
