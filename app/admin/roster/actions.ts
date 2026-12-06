"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbError, optionalInt, optionalText, text } from "@/lib/form-data";
import { parseHeight, POSITIONS } from "@/lib/team";
import type { FormState } from "@/components/form";

export async function savePlayer(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("/admin/roster");

  const playerId = optionalText(fd, "player_id");
  const teamId = text(fd, "team_id");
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
    const { error } = await supabase.from("players").update(values).eq("id", playerId);
    if (error) return { error: dbError(error) };
    revalidatePath("/admin/roster");
    redirect("/admin/roster");
  }

  const { error } = await supabase.from("players").insert({ ...values, team_id: teamId });
  if (error) return { error: dbError(error) };
  revalidatePath("/admin/roster");
  return { message: `Added ${values.first_name} ${values.last_name}.` };
}

export async function setPlayerActive(fd: FormData) {
  await requireStaff("/admin/roster");
  const supabase = await createClient();
  await supabase
    .from("players")
    .update({ active: fd.get("active") === "true" })
    .eq("id", text(fd, "player_id"));
  revalidatePath("/admin/roster");
}

export async function deletePlayer(fd: FormData) {
  await requireStaff("/admin/roster");
  const playerId = text(fd, "player_id");
  const supabase = await createClient();

  // Never silently wipe stats: players with logged shots can only be deactivated
  const [{ count: shots }, { count: fts }] = await Promise.all([
    supabase.from("shots").select("id", { count: "exact", head: true }).eq("player_id", playerId),
    supabase.from("free_throws").select("id", { count: "exact", head: true }).eq("player_id", playerId),
  ]);
  if ((shots ?? 0) + (fts ?? 0) > 0) return;

  await supabase.from("players").delete().eq("id", playerId);
  revalidatePath("/admin/roster");
  redirect("/admin/roster");
}
