import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { createClient, createShareClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type Team = Database["public"]["Tables"]["teams"]["Row"];
export type Season = Database["public"]["Tables"]["seasons"]["Row"];
export type Player = Database["public"]["Tables"]["players"]["Row"];
export type Game = Database["public"]["Tables"]["games"]["Row"];
export type MemberRole = Database["public"]["Enums"]["member_role"];

/** Share codes are lowercase letters and digits; anything else can't match. */
function isCode(code: string) {
  return /^[a-z0-9]{6,32}$/.test(code);
}

/**
 * The team behind a share link (`/t/[code]`), read the way a visitor reads
 * it. Cached per request so the layout and page share one query.
 */
export const getTeamByCode = cache(async (code: string): Promise<Team | null> => {
  if (!isCode(code)) return null;
  const supabase = await createShareClient(code);
  const { data } = await supabase.from("teams").select("*").eq("share_code", code).maybeSingle();
  return data;
});

/** The team behind a share link, or the 404 page. */
export async function teamOr404(code: string): Promise<Team> {
  const team = await getTeamByCode(code);
  if (!team) notFound();
  return team;
}

/** The signed-in user's role on a team, or null (signed out or not a member). */
export const getMembership = cache(async (teamId: string): Promise<{ user: CurrentUser; role: MemberRole } | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_members")
    .select("role")
    .eq("team_id", teamId)
    .eq("user_id", user.id)
    .maybeSingle();
  return data ? { user, role: data.role } : null;
});

/**
 * For team management pages and actions: signed in and on the team.
 * Signed-out visitors go to sign in; other accounts get the team's public page.
 */
export async function requireMember(code: string, nextPath = `/t/${code}/manage`) {
  const team = await teamOr404(code);
  const membership = await getMembership(team.id);
  if (!membership) {
    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
    redirect(`/t/${code}?notice=not_member`);
  }
  return { team, ...membership, isOwner: membership.role === "owner" };
}

/** For owner-only actions. Admins are sent back to the management home. */
export async function requireOwner(code: string, nextPath?: string) {
  const member = await requireMember(code, nextPath);
  if (!member.isOwner) redirect(`/t/${code}/manage?notice=owner_only`);
  return member;
}

/** Teams the signed-in user belongs to, newest first. */
export async function getMyTeams() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_members")
    .select("role, created_at, teams!inner(id, name, mascot, school, share_code, primary_color, secondary_color, logo_url)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  return (data ?? []).map((m) => ({ role: m.role, ...m.teams }));
}

export function teamDisplayName(team: Pick<Team, "name" | "mascot">) {
  return `${team.name}${team.mascot ? ` ${team.mascot}` : ""}`;
}

export const POSITIONS = ["PG", "SG", "SF", "PF", "C", "G", "F"] as const;

export function playerName(p: Pick<Player, "first_name" | "last_name">) {
  return `${p.first_name} ${p.last_name}`;
}

/** 74 → 6'2" */
export function formatHeight(inches: number | null) {
  if (!inches) return "—";
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

/** "6'2", "6-2", "74" → 74 */
export function parseHeight(value: string): number | null {
  const v = value.trim();
  if (!v) return null;
  const ftIn = v.match(/^(\d)\s*['\-\s]\s*(\d{1,2})"?$/);
  if (ftIn) return Number(ftIn[1]) * 12 + Number(ftIn[2]);
  if (/^\d{2}$/.test(v)) return Number(v);
  return NaN;
}

export function gradeLabel(grade: number | null) {
  const labels: Record<number, string> = { 9: "Fr", 10: "So", 11: "Jr", 12: "Sr" };
  return grade ? (labels[grade] ?? `${grade}th`) : "—";
}

export { textOn } from "@/components/theme";
