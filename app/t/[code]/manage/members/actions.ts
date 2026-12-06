"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { text } from "@/lib/form-data";
import { requireMember, requireOwner } from "@/lib/team";

const page = (code: string) => `/t/${code}/manage/members`;

/** Owner: new share link. The old one stops working, so go to the new address. */
export async function rotateShareLink(fd: FormData) {
  const code = text(fd, "code");
  const { team } = await requireOwner(code, page(code));
  const supabase = await createClient();
  const { data: newCode, error } = await supabase.rpc("rotate_share_code", { p_team: team.id });
  if (error || !newCode) redirect(`${page(code)}?error=rotate`);
  redirect(`${page(newCode)}?notice=share_rotated`);
}

/** Owner: new join link, or turn joining off. */
export async function setJoinLink(fd: FormData) {
  const code = text(fd, "code");
  const { team } = await requireOwner(code, page(code));
  const enabled = text(fd, "enabled") !== "false";
  const supabase = await createClient();
  await supabase.rpc("set_invite_code", { p_team: team.id, p_enabled: enabled });
  revalidatePath(page(code));
  redirect(`${page(code)}?notice=${enabled ? "join_reset" : "join_off"}`);
}

/** Owner: remove an admin. */
export async function removeMember(fd: FormData) {
  const code = text(fd, "code");
  const { team, user } = await requireOwner(code, page(code));
  const userId = text(fd, "user_id");
  if (!userId || userId === user.id) return;
  const supabase = await createClient();
  await supabase.from("team_members").delete().eq("team_id", team.id).eq("user_id", userId);
  revalidatePath(page(code));
}

/** Owner: hand the team to another admin; the owner becomes an admin. */
export async function transferOwnership(fd: FormData) {
  const code = text(fd, "code");
  const { team } = await requireOwner(code, page(code));
  const supabase = await createClient();
  await supabase.rpc("transfer_ownership", { p_team: team.id, p_new_owner: text(fd, "user_id") });
  revalidatePath(`/t/${code}`, "layout");
  redirect(`${page(code)}?notice=transferred`);
}

/** Admin: leave the team. */
export async function leaveTeam(fd: FormData) {
  const code = text(fd, "code");
  const { team, user, isOwner } = await requireMember(code, page(code));
  if (isOwner) redirect(`${page(code)}?error=owner_leave`);
  const supabase = await createClient();
  await supabase.from("team_members").delete().eq("team_id", team.id).eq("user_id", user.id);
  redirect("/?notice=left_team");
}
