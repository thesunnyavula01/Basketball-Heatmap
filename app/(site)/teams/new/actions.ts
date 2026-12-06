"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbError, parseTeamForm } from "@/lib/form-data";
import type { FormState } from "@/components/form";

export async function createTeam(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser("/teams/new");
  const parsed = parseTeamForm(fd);
  if (!parsed.ok) return { error: parsed.error };
  const v = parsed.values;

  const supabase = await createClient();
  const { data: team, error } = await supabase.rpc("create_team", {
    p_name: v.name,
    p_school: v.school ?? undefined,
    p_mascot: v.mascot ?? undefined,
    p_primary_color: v.primary_color,
    p_secondary_color: v.secondary_color,
    p_three_point_rule: v.three_point_rule,
  });
  if (error || !team) return { error: error ? dbError(error) : "Couldn't create the team." };

  if (v.logo_url) {
    await supabase.from("teams").update({ logo_url: v.logo_url }).eq("id", team.id);
  }
  redirect(`/t/${team.share_code}/manage?welcome=1`);
}
