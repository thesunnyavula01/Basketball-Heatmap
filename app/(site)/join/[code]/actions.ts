"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/form";

export async function joinTeam(_prev: FormState, fd: FormData): Promise<FormState> {
  const code = String(fd.get("code") ?? "").trim().toLowerCase();
  await requireUser(`/join/${code}`);

  const supabase = await createClient();
  const { data: shareCode, error } = await supabase.rpc("join_team", { p_code: code });
  if (error || !shareCode) {
    return { error: error?.code === "P0002" ? "That join link is invalid or has been reset. Ask the team owner for a new one." : (error?.message ?? "Couldn't join the team.") };
  }
  redirect(`/t/${shareCode}/manage?joined=1`);
}
