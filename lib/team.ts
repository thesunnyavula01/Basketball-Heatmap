import "server-only";

import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type Team = Database["public"]["Tables"]["teams"]["Row"];
export type Season = Database["public"]["Tables"]["seasons"]["Row"];
export type Player = Database["public"]["Tables"]["players"]["Row"];
export type Game = Database["public"]["Tables"]["games"]["Row"];

/**
 * The app tracks one team: the first one created. Cached per request so the
 * layout, header and page can all ask for it without extra queries.
 */
export const getTeam = cache(async (): Promise<Team | null> => {
  const supabase = await createPublicClient();
  const { data } = await supabase
    .from("teams")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return data;
});

export const getSeasons = cache(async (teamId: string): Promise<Season[]> => {
  const supabase = await createPublicClient();
  const { data } = await supabase
    .from("seasons")
    .select("*")
    .eq("team_id", teamId)
    .order("label", { ascending: false });
  return data ?? [];
});

/** The season marked current, else the most recent one. */
export async function getCurrentSeason(teamId: string): Promise<Season | null> {
  const seasons = await getSeasons(teamId);
  return seasons.find((s) => s.is_current) ?? seasons[0] ?? null;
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

/** Black or white text, whichever reads better on the given hex color. */
export function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#111111" : "#ffffff";
}
