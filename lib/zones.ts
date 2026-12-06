// Shot zones for the heatmap (zone chart), in court feet.
// Origin is the baseline's left corner; the rim is at (25, 5.25). See lib/court.ts.

import {
  COURT_LENGTH,
  COURT_WIDTH,
  cornerBreakY,
  FREE_THROW_LINE_Y,
  isThreePointer,
  laneWidth,
  RIM,
  THREE_POINT_LINES,
  type ThreePointRule,
} from "@/lib/court";

export type ZoneId =
  | "restricted"
  | "paint"
  | "mid_left"
  | "mid_right"
  | "corner3_left"
  | "corner3_right"
  | "wing3_left"
  | "wing3_right"
  | "top3";

export const ZONES: { id: ZoneId; label: string; short: string; three: boolean }[] = [
  { id: "restricted", label: "Restricted area", short: "RA", three: false },
  { id: "paint", label: "Paint (non-RA)", short: "Paint", three: false },
  { id: "mid_left", label: "Left mid-range", short: "L mid", three: false },
  { id: "mid_right", label: "Right mid-range", short: "R mid", three: false },
  { id: "corner3_left", label: "Left corner 3", short: "L corner", three: true },
  { id: "wing3_left", label: "Left wing 3", short: "L wing", three: true },
  { id: "top3", label: "Top of the key 3", short: "Top 3", three: true },
  { id: "wing3_right", label: "Right wing 3", short: "R wing", three: true },
  { id: "corner3_right", label: "Right corner 3", short: "R corner", three: true },
];

/** Shots within this distance of the rim are "restricted area", whatever the rule. */
export const RESTRICTED_RADIUS = 4;
/** Threes below this height (ft from the baseline) are corner threes. */
const CORNER_ZONE_Y = 14;
/** Above-the-break threes within this angle of straight-on are "top". */
const TOP_ANGLE_DEG = 30;

const cornerY = (rule: ThreePointRule) => Math.max(cornerBreakY(rule), CORNER_ZONE_Y);

/**
 * Typical field-goal percentage per zone, used as the "average" the heatmap
 * colors against. High school numbers are rough NFHS-level averages; college
 * and NBA use their own (higher) levels.
 */
const BASELINES: Record<"hs" | "pro", Record<ZoneId, number>> = {
  hs: {
    restricted: 0.55,
    paint: 0.4,
    mid_left: 0.35,
    mid_right: 0.35,
    corner3_left: 0.33,
    corner3_right: 0.33,
    wing3_left: 0.3,
    wing3_right: 0.3,
    top3: 0.3,
  },
  pro: {
    restricted: 0.63,
    paint: 0.42,
    mid_left: 0.4,
    mid_right: 0.4,
    corner3_left: 0.38,
    corner3_right: 0.38,
    wing3_left: 0.35,
    wing3_right: 0.35,
    top3: 0.35,
  },
};

export function zoneBaseline(zone: ZoneId, rule: ThreePointRule) {
  return BASELINES[rule === "hs" ? "hs" : "pro"][zone];
}

export function baselineLabel(rule: ThreePointRule) {
  return rule === "hs" ? "typical high school averages" : rule === "college" ? "typical college averages" : "typical NBA averages";
}

/** Which zone a shot at (x, y) belongs to. Mirrors the shapes from zonePaths(). */
export function zoneOf(x: number, y: number, rule: ThreePointRule = "hs"): ZoneId {
  const dx = x - RIM.x;
  const dy = y - RIM.y;
  if (Math.hypot(dx, dy) <= RESTRICTED_RADIUS) return "restricted";

  if (!isThreePointer(x, y, rule)) {
    const half = laneWidth(rule) / 2;
    if (Math.abs(dx) <= half && y <= FREE_THROW_LINE_Y) return "paint";
    return dx < 0 ? "mid_left" : "mid_right";
  }

  if (y <= cornerY(rule)) return dx < 0 ? "corner3_left" : "corner3_right";
  const angle = (Math.atan2(dx, dy) * 180) / Math.PI; // 0 = straight on
  if (Math.abs(angle) <= TOP_ANGLE_DEG) return "top3";
  return dx < 0 ? "wing3_left" : "wing3_right";
}

export type ZoneStat = { fgm: number; fga: number };

export function zoneStats(shots: { x: number; y: number; made: boolean }[], rule: ThreePointRule) {
  const stats = Object.fromEntries(ZONES.map((z) => [z.id, { fgm: 0, fga: 0 }])) as Record<ZoneId, ZoneStat>;
  for (const s of shots) {
    const z = stats[zoneOf(s.x, s.y, rule)];
    z.fga++;
    if (s.made) z.fgm++;
  }
  return stats;
}

// ---------- Drawing ----------

const sy = (y: number) => COURT_LENGTH - y;
const pt = (x: number, y: number) => `${x.toFixed(3)} ${sy(y).toFixed(3)}`;

/** x on the 3-point arc at height y, on the given side (-1 left, 1 right). */
function arcX(rule: ThreePointRule, y: number, side: -1 | 1) {
  const { radius } = THREE_POINT_LINES[rule];
  return RIM.x + side * Math.sqrt(Math.max(radius * radius - (y - RIM.y) ** 2, 0));
}

/**
 * SVG path data (in the Court's SVG space, where svgY = 47 - y) for every
 * zone, plus a label anchor in court feet.
 */
export function zonePaths(rule: ThreePointRule): Record<ZoneId, { d: string; label: { x: number; y: number } }> {
  const { radius: r, corner } = THREE_POINT_LINES[rule];
  const breakY = cornerBreakY(rule);
  const cY = cornerY(rule);
  const half = laneWidth(rule) / 2;
  const laneL = RIM.x - half;
  const laneR = RIM.x + half;
  const ftY = FREE_THROW_LINE_Y;
  const top = RIM.y + r;
  const ra = RESTRICTED_RADIUS;

  const t = (TOP_ANGLE_DEG * Math.PI) / 180;
  // Where the ±30° rays from the rim meet the arc and the half-court line.
  const rayArcL = { x: RIM.x - r * Math.sin(t), y: RIM.y + r * Math.cos(t) };
  const rayArcR = { x: RIM.x + r * Math.sin(t), y: rayArcL.y };
  const rayEdge = Math.min((COURT_LENGTH - RIM.y) * Math.tan(t), RIM.x);
  const rayTopL = RIM.x - rayEdge;
  const rayTopR = RIM.x + rayEdge;

  // Arc segments. In SVG space, sweep=1 runs clockwise on screen, i.e. left→right over the top.
  const arcTo = (x: number, y: number, sweep: 0 | 1) => `A ${r} ${r} 0 0 ${sweep} ${pt(x, y)}`;
  const cornerLX = arcX(rule, cY, -1);
  const cornerRX = arcX(rule, cY, 1);
  const leftCornerTop = cY > breakY ? `L ${pt(RIM.x - corner, breakY)} ${arcTo(cornerLX, cY, 1)}` : `L ${pt(RIM.x - corner, cY)}`;
  const rightCornerTop = cY > breakY ? `L ${pt(RIM.x + corner, breakY)} ${arcTo(cornerRX, cY, 0)}` : `L ${pt(RIM.x + corner, cY)}`;
  const leftCornerX = cY > breakY ? cornerLX : RIM.x - corner;
  const rightCornerX = cY > breakY ? cornerRX : RIM.x + corner;

  // Restricted-area circle as two arcs (for the even-odd cutout from the paint too)
  const raCircle = `M ${pt(RIM.x - ra, RIM.y)} A ${ra} ${ra} 0 1 1 ${pt(RIM.x + ra, RIM.y)} A ${ra} ${ra} 0 1 1 ${pt(RIM.x - ra, RIM.y)} Z`;

  return {
    restricted: { d: raCircle, label: { x: RIM.x, y: RIM.y + 1.6 } },
    paint: {
      d: `M ${pt(laneL, 0)} L ${pt(laneR, 0)} L ${pt(laneR, ftY)} L ${pt(laneL, ftY)} Z ${raCircle}`,
      label: { x: RIM.x, y: (RIM.y + ra + ftY) / 2 + 0.6 },
    },
    mid_left: {
      d: `M ${pt(RIM.x - corner, 0)} L ${pt(RIM.x - corner, breakY)} ${arcTo(RIM.x, top, 1)} L ${pt(RIM.x, ftY)} L ${pt(laneL, ftY)} L ${pt(laneL, 0)} Z`,
      label: { x: (RIM.x - corner + laneL) / 2, y: Math.min(ftY - 4, breakY + 3) },
    },
    mid_right: {
      d: `M ${pt(RIM.x + corner, 0)} L ${pt(RIM.x + corner, breakY)} ${arcTo(RIM.x, top, 0)} L ${pt(RIM.x, ftY)} L ${pt(laneR, ftY)} L ${pt(laneR, 0)} Z`,
      label: { x: (RIM.x + corner + laneR) / 2, y: Math.min(ftY - 4, breakY + 3) },
    },
    corner3_left: {
      d: `M ${pt(0, 0)} L ${pt(RIM.x - corner, 0)} ${leftCornerTop} L ${pt(0, cY)} Z`,
      label: { x: (RIM.x - corner) / 2, y: cY / 2 },
    },
    corner3_right: {
      d: `M ${pt(COURT_WIDTH, 0)} L ${pt(RIM.x + corner, 0)} ${rightCornerTop} L ${pt(COURT_WIDTH, cY)} Z`,
      label: { x: (COURT_WIDTH + RIM.x + corner) / 2, y: cY / 2 },
    },
    wing3_left: {
      d: `M ${pt(0, cY)} L ${pt(leftCornerX, cY)} ${arcTo(rayArcL.x, rayArcL.y, 1)} L ${pt(rayTopL, COURT_LENGTH)} L ${pt(0, COURT_LENGTH)} Z`,
      label: { x: Math.max(rayArcL.x / 2, 4), y: (cY + COURT_LENGTH) / 2 + 2 },
    },
    wing3_right: {
      d: `M ${pt(COURT_WIDTH, cY)} L ${pt(rightCornerX, cY)} ${arcTo(rayArcR.x, rayArcR.y, 0)} L ${pt(rayTopR, COURT_LENGTH)} L ${pt(COURT_WIDTH, COURT_LENGTH)} Z`,
      label: { x: Math.min((rayArcR.x + COURT_WIDTH) / 2, COURT_WIDTH - 4), y: (cY + COURT_LENGTH) / 2 + 2 },
    },
    top3: {
      d: `M ${pt(rayArcL.x, rayArcL.y)} ${arcTo(rayArcR.x, rayArcR.y, 1)} L ${pt(rayTopR, COURT_LENGTH)} L ${pt(rayTopL, COURT_LENGTH)} Z`,
      label: { x: RIM.x, y: (top + COURT_LENGTH) / 2 + 1 },
    },
  };
}

// ---------- Color ----------

const COLD = [37, 99, 235]; // blue-600
const MID = [212, 212, 216]; // zinc-300
const HOT = [220, 38, 38]; // red-600

function mix(a: number[], b: number[], t: number) {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** Percentage-point gap from the baseline at which a zone is fully hot or cold. */
export const HEAT_RANGE = 0.15;

/** Cold (blue) → neutral (gray) → hot (red) for FG% compared with the zone baseline. */
export function heatColor(fgPct: number, baseline: number) {
  const t = Math.max(-1, Math.min(1, (fgPct - baseline) / HEAT_RANGE));
  return t < 0 ? mix(MID, COLD, -t) : mix(MID, HOT, t);
}

/** Sequential color for "share of shots" (used when only makes or misses are shown). */
export function frequencyColor(share: number) {
  const t = Math.max(0, Math.min(1, share / 0.3));
  return mix([254, 243, 199], [234, 88, 12], t); // amber-100 → orange-600
}
