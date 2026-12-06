// Half-court geometry, in feet. Origin is the baseline's left corner:
// x runs 0 → 50 across the baseline, y runs 0 → 47 from baseline to half court.
// Mirrors public.is_three_pointer() in supabase/migrations/20261205000000_init.sql.

export const COURT_WIDTH = 50;
export const COURT_LENGTH = 47; // half court
export const RIM = { x: 25, y: 5.25 } as const;

export type ThreePointRule = "hs" | "college" | "nba";

/** radius = arc distance from rim center; corner = distance of corner lines from rim center. */
export const THREE_POINT_LINES: Record<
  ThreePointRule,
  { label: string; radius: number; corner: number }
> = {
  hs: { label: "High school (NFHS 19'9\")", radius: 19.75, corner: 19.75 },
  college: { label: "College (22'1.75\")", radius: 22.146, corner: 21.65 },
  nba: { label: "NBA (23'9\", 22' corners)", radius: 23.75, corner: 22 },
};

/** y where the straight corner line meets the arc. */
export function cornerBreakY(rule: ThreePointRule): number {
  const { radius, corner } = THREE_POINT_LINES[rule];
  return RIM.y + Math.sqrt(Math.max(radius * radius - corner * corner, 0));
}

/** A shot on the line counts as a 2. */
export function isThreePointer(x: number, y: number, rule: ThreePointRule = "hs"): boolean {
  const { radius, corner } = THREE_POINT_LINES[rule];
  const dx = x - RIM.x;
  const dy = y - RIM.y;
  if (y <= cornerBreakY(rule)) return Math.abs(dx) > corner;
  return Math.hypot(dx, dy) > radius;
}

export function shotDistanceFt(x: number, y: number): number {
  return Math.hypot(x - RIM.x, y - RIM.y);
}

/** Lane (key) width in feet: 16' in the NBA, 12' in high school and college. */
export function laneWidth(rule: ThreePointRule): number {
  return rule === "nba" ? 16 : 12;
}

export const FREE_THROW_LINE_Y = 19; // 15' from the backboard, which is 4' from the baseline
export const BACKBOARD_Y = 4;

/** Clamp a point onto the half court. */
export function clampToCourt(x: number, y: number) {
  return {
    x: Math.min(Math.max(x, 0), COURT_WIDTH),
    y: Math.min(Math.max(y, 0), COURT_LENGTH),
  };
}
