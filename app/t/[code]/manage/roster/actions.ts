"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError, optionalInt, optionalText, text } from "@/lib/form-data";
import { parseHeight, POSITIONS, requireMember } from "@/lib/team";
import type { FormState } from "@/components/form";

/** The team named by the form's share code; RLS also checks membership on every write. */
async function rosterTeam(fd: FormData) {
  const code = text(fd, "code");
  const { team } = await requireMember(code, `/t/${code}/manage/roster`);
  return { code, teamId: team.id, path: `/t/${code}/manage/roster` };
}

export async function savePlayer(_prev: FormState, fd: FormData): Promise<FormState> {
  const { teamId, path } = await rosterTeam(fd);

  const playerId = optionalText(fd, "player_id");
  const jersey = optionalInt(fd, "jersey_number");
  const grade = optionalInt(fd, "grade");
  const height = parseHeight(text(fd, "height"));
  const position = optionalText(fd, "position");

  const values = {
    first_name: text(fd, "first_name"),
    last_name: text(fd, "last_name"),
    jersey_number: jersey,
    position,
    grade,
    height_inches: height,
  };

  if (!values.first_name || !values.last_name) return { error: "First and last name are required." };
  if (jersey !== null && (Number.isNaN(jersey) || jersey < 0 || jersey > 99))
    return { error: "Jersey number must be 0–99." };
  if (grade !== null && (Number.isNaN(grade) || grade < 6 || grade > 12))
    return { error: "Grade must be 6–12." };
  if (height !== null && (Number.isNaN(height) || height < 48 || height > 96))
    return { error: "Height looks off. Use 6'2\" or inches like 74." };
  if (position && !(POSITIONS as readonly string[]).includes(position))
    return { error: "Pick a position from the list." };

  const supabase = await createClient();

  // Warn about a duplicate jersey among active players (allowed, but usually a typo)
  if (jersey !== null) {
    let dupe = supabase
      .from("players")
      .select("first_name, last_name")
      .eq("team_id", teamId)
      .eq("jersey_number", jersey)
      .eq("active", true);
    if (playerId) dupe = dupe.neq("id", playerId);
    const { data: clash } = await dupe.limit(1).maybeSingle();
    if (clash && fd.get("allow_duplicate") !== "on") {
      return {
        error: `#${jersey} is already worn by ${clash.first_name} ${clash.last_name}. Tick "Allow duplicate number" to save anyway.`,
      };
    }
  }

  if (playerId) {
    const { error } = await supabase.from("players").update(values).eq("id", playerId).eq("team_id", teamId);
    if (error) return { error: dbError(error) };
    revalidatePath(path);
    redirect(path);
  }

  const { error } = await supabase.from("players").insert({ ...values, team_id: teamId });
  if (error) return { error: dbError(error) };
  revalidatePath(path);
  return { message: `Added ${values.first_name} ${values.last_name}.` };
}

export async function setPlayerActive(fd: FormData) {
  const { teamId, path } = await rosterTeam(fd);
  const supabase = await createClient();
  await supabase
    .from("players")
    .update({ active: fd.get("active") === "true" })
    .eq("id", text(fd, "player_id"))
    .eq("team_id", teamId);
  revalidatePath(path);
}

export async function deletePlayer(fd: FormData) {
  const { teamId, path } = await rosterTeam(fd);
  const playerId = text(fd, "player_id");
  const supabase = await createClient();

  // Never silently wipe stats: players with logged shots can only be deactivated
  const [{ count: shots }, { count: fts }] = await Promise.all([
    supabase.from("shots").select("id", { count: "exact", head: true }).eq("player_id", playerId),
    supabase.from("free_throws").select("id", { count: "exact", head: true }).eq("player_id", playerId),
  ]);
  if ((shots ?? 0) + (fts ?? 0) > 0) return;

  await supabase.from("players").delete().eq("id", playerId).eq("team_id", teamId);
  revalidatePath(path);
  redirect(path);
}
