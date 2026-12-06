"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbError, isHexColor, optionalText, text } from "@/lib/form-data";
import type { FormState } from "@/components/form";
import type { Database } from "@/types/database";

type Rule = Database["public"]["Enums"]["three_point_rule"];
const RULES: Rule[] = ["hs", "college", "nba"];

export async function saveTeam(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("/admin/team");

  const teamId = optionalText(fd, "team_id");
  const values = {
    name: text(fd, "name"),
    school: optionalText(fd, "school"),
    mascot: optionalText(fd, "mascot"),
    primary_color: text(fd, "primary_color"),
    secondary_color: text(fd, "secondary_color"),
    logo_url: optionalText(fd, "logo_url"),
    three_point_rule: text(fd, "three_point_rule") as Rule,
  };

  if (!values.name) return { error: "Team name is required." };
  if (!isHexColor(values.primary_color) || !isHexColor(values.secondary_color))
    return { error: "Colors must be hex values like #0b3d91." };
  if (!RULES.includes(values.three_point_rule)) return { error: "Pick a three-point line." };
  if (values.logo_url && !/^https:\/\//.test(values.logo_url))
    return { error: "Logo URL must start with https://" };

  const supabase = await createClient();

  if (!teamId) {
    const { data: team, error } = await supabase.from("teams").insert(values).select("id").single();
    if (error) return { error: dbError(error) };
    // A new team needs a season before games can be added
    const year = new Date().getFullYear();
    await supabase
      .from("seasons")
      .insert({ team_id: team.id, label: `${year}-${String(year + 1).slice(2)}`, is_current: true });
    revalidatePath("/", "layout");
    return { message: "Team created." };
  }

  const { data: before } = await supabase
    .from("teams")
    .select("three_point_rule")
    .eq("id", teamId)
    .single();

  const { error } = await supabase.from("teams").update(values).eq("id", teamId);
  if (error) return { error: dbError(error) };

  let note = "";
  if (before && before.three_point_rule !== values.three_point_rule) {
    // Re-run the shots trigger so is_three matches the new line.
    const { data: seasons } = await supabase.from("seasons").select("id").eq("team_id", teamId);
    const seasonIds = (seasons ?? []).map((s) => s.id);
    const { data: games } = seasonIds.length
      ? await supabase.from("games").select("id").in("season_id", seasonIds)
      : { data: [] };
    const gameIds = (games ?? []).map((g) => g.id);
    if (gameIds.length) {
      const { error: recalcError } = await supabase
        .from("shots")
        .update({ is_three: false }) // value is overwritten by the trigger
        .in("game_id", gameIds);
      if (recalcError) return { error: `Saved, but re-scoring shots failed: ${dbError(recalcError)}` };
    }
    note = " Existing shots were re-scored for the new three-point line.";
  }

  revalidatePath("/", "layout");
  return { message: `Team saved.${note}` };
}

export async function addSeason(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff("/admin/team");
  const teamId = text(fd, "team_id");
  const label = text(fd, "label");
  const makeCurrent = fd.get("is_current") === "on";
  if (!/^\d{4}(-\d{2,4})?$/.test(label)) return { error: "Use a label like 2026-27." };

  const supabase = await createClient();
  if (makeCurrent) {
    await supabase.from("seasons").update({ is_current: false }).eq("team_id", teamId);
  }
  const { error } = await supabase
    .from("seasons")
    .insert({ team_id: teamId, label, is_current: makeCurrent });
  if (error) return { error: dbError(error) };

  revalidatePath("/", "layout");
  return { message: `Season ${label} added.` };
}

export async function setCurrentSeason(fd: FormData) {
  await requireStaff("/admin/team");
  const teamId = text(fd, "team_id");
  const seasonId = text(fd, "season_id");
  const supabase = await createClient();
  // Clear first: only one current season per team is allowed
  await supabase.from("seasons").update({ is_current: false }).eq("team_id", teamId);
  await supabase.from("seasons").update({ is_current: true }).eq("id", seasonId);
  revalidatePath("/", "layout");
}

export async function deleteSeason(fd: FormData) {
  await requireStaff("/admin/team");
  const seasonId = text(fd, "season_id");
  const supabase = await createClient();
  // Only empty seasons can be deleted from the UI (deleting cascades to games)
  const { count } = await supabase
    .from("games")
    .select("id", { count: "exact", head: true })
    .eq("season_id", seasonId);
  if (count) return;
  await supabase.from("seasons").delete().eq("id", seasonId);
  revalidatePath("/", "layout");
}
