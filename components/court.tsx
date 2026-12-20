"use client";

import { useRef, type ReactNode } from "react";
import {
  BACKBOARD_Y,
  clampToCourt,
  COURT_LENGTH,
  COURT_WIDTH,
  cornerBreakY,
  FREE_THROW_LINE_Y,
  laneWidth,
  RIM,
  THREE_POINT_LINES,
  type ThreePointRule,
} from "@/lib/court";

/**
 * SVG half court drawn in feet, baseline at the bottom (like a broadcast
 * shot chart), or rotated 180° with `flipped` so the basket is at the top.
 * Court coordinates: x 0→50 left→right, y 0→47 baseline→half court. SVG y
 * grows downward, so svgY = 47 - y.
 */

export type CourtShot = {
  id: string;
  x_ft: number;
  y_ft: number;
  made: boolean;
  /** dimmed, e.g. still saving */
  faded?: boolean;
  highlighted?: boolean;
};

const PAD = 1.5;
const sy = (y: number) => COURT_LENGTH - y;

export function Court({
  rule = "hs",
  shots = [],
  marker,
  onCourtClick,
  onShotClick,
  className,
  flipped = false,
  children,
}: {
  rule?: ThreePointRule;
  shots?: CourtShot[];
  /** A pending spot (e.g. where the scorer just tapped) */
  marker?: { x: number; y: number } | null;
  onCourtClick?: (pt: { x: number; y: number }) => void;
  onShotClick?: (id: string) => void;
  className?: string;
  /** Rotate the court 180° so the basket sits at the top (easier for a scorer logging shots) */
  flipped?: boolean;
  /** Extra SVG layers (heatmap zones, shot density), drawn over the lines and under the dots */
  children?: ReactNode;
}) {
  // Clicks are mapped through the court group, so its 180° rotation is undone automatically
  const courtRef = useRef<SVGGElement>(null);

  function handleClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!onCourtClick || !courtRef.current) return;
    const ctm = courtRef.current.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const { x, y } = clampToCourt(pt.x, COURT_LENGTH - pt.y);
    onCourtClick({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
  }

  const { radius, corner } = THREE_POINT_LINES[rule];
  const breakY = cornerBreakY(rule);
  const lane = laneWidth(rule);
  const laneL = RIM.x - lane / 2;
  const laneR = RIM.x + lane / 2;

  return (
    <svg
      viewBox={`${-PAD} ${-PAD} ${COURT_WIDTH + PAD * 2} ${COURT_LENGTH + PAD * 2}`}
      className={`block h-auto w-full touch-manipulation select-none ${onCourtClick ? "cursor-crosshair" : ""} ${className ?? ""}`}
      onClick={handleClick}
      role={onCourtClick ? "button" : "img"}
      aria-label={onCourtClick ? "Basketball half court. Tap where the shot was taken." : "Shot chart"}
    >
      <rect x={-PAD} y={-PAD} width={COURT_WIDTH + PAD * 2} height={COURT_LENGTH + PAD * 2} fill="#161616" />

      <g ref={courtRef} transform={flipped ? `rotate(180 ${COURT_WIDTH / 2} ${COURT_LENGTH / 2})` : undefined}>

        <g fill="none" stroke="#e5e5e5" strokeWidth={0.12} strokeLinecap="round">
          {/* Sidelines, baseline and half-court line */}
          <rect x={0} y={0} width={COURT_WIDTH} height={COURT_LENGTH} />
          {/* Center circle (lower half) */}
          <path d={`M ${RIM.x - 6} 0 A 6 6 0 0 0 ${RIM.x + 6} 0`} />
          {/* Lane */}
          <rect x={laneL} y={sy(FREE_THROW_LINE_Y)} width={lane} height={FREE_THROW_LINE_Y} />
          {/* Free-throw circle: solid outside the lane, dashed inside */}
          <path d={`M ${RIM.x - 6} ${sy(FREE_THROW_LINE_Y)} A 6 6 0 0 1 ${RIM.x + 6} ${sy(FREE_THROW_LINE_Y)}`} />
          <path
            d={`M ${RIM.x - 6} ${sy(FREE_THROW_LINE_Y)} A 6 6 0 0 0 ${RIM.x + 6} ${sy(FREE_THROW_LINE_Y)}`}
            strokeDasharray="1 0.9"
          />
          {/* Lane-line hash marks */}
          {[7, 8, 11, 14].map((y) => (
            <g key={y}>
              <line x1={laneL - 0.7} y1={sy(y)} x2={laneL} y2={sy(y)} />
              <line x1={laneR} y1={sy(y)} x2={laneR + 0.7} y2={sy(y)} />
            </g>
          ))}
          {/* Restricted-area arc (not used in high school) */}
          {rule !== "hs" && (
            <path d={`M ${RIM.x - 4} ${sy(RIM.y)} A 4 4 0 0 1 ${RIM.x + 4} ${sy(RIM.y)}`} />
          )}
          {/* Three-point line: straight corners, then the arc */}
          <path
            d={`M ${RIM.x - corner} ${sy(0)} L ${RIM.x - corner} ${sy(breakY)} A ${radius} ${radius} 0 0 1 ${RIM.x + corner} ${sy(breakY)} L ${RIM.x + corner} ${sy(0)}`}
          />
          {/* Backboard and rim */}
          <line x1={RIM.x - 3} y1={sy(BACKBOARD_Y)} x2={RIM.x + 3} y2={sy(BACKBOARD_Y)} strokeWidth={0.2} />
          <circle cx={RIM.x} cy={sy(RIM.y)} r={0.75} />
        </g>

        {children}

        {/* Shots: makes filled in team color, misses as gray rings */}
        <g>
          {shots.map((s) => (
            <circle
              key={s.id}
              cx={s.x_ft}
              cy={sy(s.y_ft)}
              r={s.highlighted ? 1.05 : 0.75}
              fill={s.made ? "var(--brand, #0b3d91)" : "transparent"}
              stroke={s.highlighted ? "#facc15" : s.made ? "#ffffff" : "#9ca3af"}
              strokeWidth={s.highlighted ? 0.3 : s.made ? 0.12 : 0.22}
              opacity={s.faded ? 0.5 : 1}
              className={onShotClick ? "cursor-pointer" : undefined}
              onClick={
                onShotClick
                  ? (e) => {
                      e.stopPropagation();
                      onShotClick(s.id);
                    }
                  : undefined
              }
            />
          ))}
        </g>

        {marker && (
          <g pointerEvents="none">
            <circle cx={marker.x} cy={sy(marker.y)} r={1.1} fill="none" stroke="#facc15" strokeWidth={0.3} />
            <line x1={marker.x - 1.8} y1={sy(marker.y)} x2={marker.x + 1.8} y2={sy(marker.y)} stroke="#facc15" strokeWidth={0.12} />
            <line x1={marker.x} y1={sy(marker.y) - 1.8} x2={marker.x} y2={sy(marker.y) + 1.8} stroke="#facc15" strokeWidth={0.12} />
          </g>
        )}
      </g>
    </svg>
  );
}

/** Legend matching the reference chart: makes vs misses. */
export function CourtLegend() {
  return (
    <div className="flex items-center gap-5 text-xs text-zinc-500">
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-full border border-white bg-[var(--brand)]" /> makes
      </span>
      <span className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 rounded-full border-2 border-zinc-400 bg-transparent" /> misses
      </span>
    </div>
  );
}
