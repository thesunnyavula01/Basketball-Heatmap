"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError, parseTeamForm, text } from "@/lib/form-data";
import { requireMember, requireOwner } from "@/lib/team";
import type { FormState } from "@/components/form";

/** Owner only: name, colors, logo and three-point line. */
export async function saveTeam(_prev: FormState, fd: FormData): Promise<FormState> {
  const code = text(fd, "code");
  const { team } = await requireOwner(code, `/t/${code}/manage/team`);
  const parsed = parseTeamForm(fd);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const { error } = await supabase.from("teams").update(parsed.values).eq("id", team.id);
  if (error) return { error: dbError(error) };

  let note = "";
  if (team.three_point_rule !== parsed.values.three_point_rule) {
    // Re-run the shots trigger so is_three matches the new line.
    const { error: recalcError } = await supabase
      .from("shots")
      .update({ is_three: false }) // value is overwritten by the trigger
      .eq("team_id", team.id);
    if (recalcError) return { error: `Saved, but re-scoring shots failed: ${dbError(recalcError)}` };
    note = " Existing shots were re-scored for the new three-point line.";
  }

  revalidatePath(`/t/${code}`, "layout");
  return { message: `Team saved.${note}` };
}

/** Owner only: deletes the team and everything in it. */
export async function deleteTeam(_prev: FormState, fd: FormData): Promise<FormState> {
  const code = text(fd, "code");
  const { team } = await requireOwner(code, `/t/${code}/manage/team`);
  if (text(fd, "confirm_name").toLowerCase() !== team.name.toLowerCase()) {
    return { error: `Type the team name (${team.name}) to confirm.` };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("teams").delete().eq("id", team.id);
  if (error) return { error: dbError(error) };
  redirect("/?notice=team_deleted");
}

async function seasonTeam(fd: FormData) {
  const code = text(fd, "code");
  const { team } = await requireMember(code, `/t/${code}/manage/team`);
  return { code, teamId: team.id };
}

export async function addSeason(_prev: FormState, fd: FormData): Promise<FormState> {
  const { code, teamId } = await seasonTeam(fd);
  const label = text(fd, "label");
  const makeCurrent = fd.get("is_current") === "on";
  if (!/^\d{4}(-\d{2,4})?$/.test(label)) return { error: "Use a label like 2026-27." };

  const supabase = await createClient();
  if (makeCurrent) {
    await supabase.from("seasons").update({ is_current: false }).eq("team_id", teamId);
  }
  const { error } = await supabase.from("seasons").insert({ team_id: teamId, label, is_current: makeCurrent });
  if (error) return { error: dbError(error) };

  revalidatePath(`/t/${code}`, "layout");
  return { message: `Season ${label} added.` };
}

export async function setCurrentSeason(fd: FormData) {
  const { code, teamId } = await seasonTeam(fd);
  const seasonId = text(fd, "season_id");
  const supabase = await createClient();
  // Clear first: only one current season per team is allowed
  await supabase.from("seasons").update({ is_current: false }).eq("team_id", teamId);
  await supabase.from("seasons").update({ is_current: true }).eq("id", seasonId).eq("team_id", teamId);
  revalidatePath(`/t/${code}`, "layout");
}

export async function deleteSeason(fd: FormData) {
  const { code, teamId } = await seasonTeam(fd);
  const seasonId = text(fd, "season_id");
  const supabase = await createClient();
  // Only empty seasons can be deleted from the UI (deleting cascades to games)
  const { count } = await supabase
    .from("games")
    .select("id", { count: "exact", head: true })
    .eq("season_id", seasonId);
  if (count) return;
  await supabase.from("seasons").delete().eq("id", seasonId).eq("team_id", teamId);
  revalidatePath(`/t/${code}`, "layout");
}
