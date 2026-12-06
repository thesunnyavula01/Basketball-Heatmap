"use client";

import { useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Court, CourtLegend } from "@/components/court";
import { COURT_LENGTH, COURT_WIDTH, type ThreePointRule } from "@/lib/court";
import { canShareFiles, chartToPng, downloadBlob, shareBlob, slugify, type ExportLegend } from "@/lib/export-chart";
import { pct, periodLabel } from "@/lib/stats";
import {
  baselineLabel,
  frequencyColor,
  HEAT_RANGE,
  heatColor,
  zoneBaseline,
  zonePaths,
  ZONES,
  zoneStats,
  type ZoneId,
  type ZoneStat,
} from "@/lib/zones";

/** One field-goal attempt, as the public charts need it (court feet). */
export type ChartShot = {
  id: string;
  player_id: string;
  game_id: string;
  x: number;
  y: number;
  made: boolean;
  is_three: boolean;
  period: number;
};

type Option = { id: string; label: string };
type View = "shots" | "zones" | "heat";
type Result = "all" | "makes" | "misses";

const VIEWS: { id: View; label: string }[] = [
  { id: "shots", label: "Shot chart" },
  { id: "zones", label: "Zones" },
  { id: "heat", label: "Heat" },
];

/**
 * Shot chart + heatmap with filters. Filtering happens in the browser, so
 * switching player, game, period or makes/misses updates every view at once.
 */
export function ShotChartExplorer({
  shots,
  rule,
  players,
  games,
  defaultView = "shots",
  emptyText = "No shots logged yet.",
  exportTitle,
}: {
  shots: ChartShot[];
  rule: ThreePointRule;
  /** Show a player filter with these options */
  players?: Option[];
  /** Show a game filter with these options */
  games?: Option[];
  defaultView?: View;
  emptyText?: string;
  /** Title on exported PNGs, e.g. "Demo Team Eagles · 2026-27" */
  exportTitle?: string;
}) {
  const [view, setView] = useState<View>(defaultView);
  const [player, setPlayer] = useState("");
  const [game, setGame] = useState("");
  const [period, setPeriod] = useState("");
  const [result, setResult] = useState<Result>("all");

  const periods = useMemo(() => [...new Set(shots.map((s) => s.period))].sort((a, b) => a - b), [shots]);

  // Only offer options that have shots
  const playerOpts = useMemo(() => {
    const ids = new Set(shots.map((s) => s.player_id));
    return (players ?? []).filter((p) => ids.has(p.id));
  }, [players, shots]);
  const gameOpts = useMemo(() => {
    const ids = new Set(shots.map((s) => s.game_id));
    return (games ?? []).filter((g) => ids.has(g.id));
  }, [games, shots]);

  // Attempts matching every filter except makes/misses (FG% needs both)
  const attempts = useMemo(
    () =>
      shots.filter(
        (s) =>
          (!player || s.player_id === player) && (!game || s.game_id === game) && (!period || s.period === Number(period)),
      ),
    [shots, player, game, period],
  );
  const visible = useMemo(
    () => (result === "all" ? attempts : attempts.filter((s) => s.made === (result === "makes"))),
    [attempts, result],
  );

  const summary = useMemo(() => {
    const t = { fgm: 0, fga: 0, fg3m: 0, fg3a: 0 };
    for (const s of attempts) {
      t.fga++;
      if (s.is_three) t.fg3a++;
      if (s.made) {
        t.fgm++;
        if (s.is_three) t.fg3m++;
      }
    }
    return t;
  }, [attempts]);

  const zoneData = useMemo(() => zoneStats(visible, rule), [visible, rule]);
  const filtered = Boolean(player || game || period || result !== "all");
  const chartRef = useRef<HTMLDivElement>(null);

  const summaryText = `FG ${summary.fgm}/${summary.fga} (${pct(summary.fgm, summary.fga)}%) · 3PT ${summary.fg3m}/${summary.fg3a} (${pct(summary.fg3m, summary.fg3a)}%)`;
  const legend: ExportLegend =
    view === "shots"
      ? { kind: "dots" }
      : view === "heat"
        ? { kind: "gradient", left: "Fewer shots", right: "More shots", stops: HEAT_STOPS.map((s) => s.color), note: "Shot density" }
        : result === "all"
          ? {
              kind: "gradient",
              left: "Cold",
              right: "Hot",
              stops: [heatColor(-1, 0), heatColor(0, 0), heatColor(1, 0)],
              note: `FG% vs. ${baselineLabel(rule)} (±${HEAT_RANGE * 100} pts = full color)`,
            }
          : { kind: "gradient", left: "Few", right: "Many", stops: [frequencyColor(0), frequencyColor(0.3)], note: `Share of ${result} by zone` };
  // What the chart currently shows, for the PNG's subtitle and file name
  const filterText = [
    VIEWS.find((v) => v.id === view)!.label,
    player ? playerOpts.find((p) => p.id === player)?.label : null,
    game ? gameOpts.find((g) => g.id === game)?.label : null,
    period ? periodLabel(Number(period)) : null,
    result === "makes" ? "Makes only" : result === "misses" ? "Misses only" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const select =
    "h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 max-w-full";

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {playerOpts.length > 1 && (
          <select aria-label="Player" value={player} onChange={(e) => setPlayer(e.target.value)} className={select}>
            <option value="">All players</option>
            {playerOpts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        {gameOpts.length > 1 && (
          <select aria-label="Game" value={game} onChange={(e) => setGame(e.target.value)} className={select}>
            <option value="">All games</option>
            {gameOpts.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        )}
        {periods.length > 1 && (
          <select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)} className={select}>
            <option value="">All periods</option>
            {periods.map((p) => (
              <option key={p} value={p}>
                {periodLabel(p)}
              </option>
            ))}
          </select>
        )}
        <Segmented
          label="Result"
          value={result}
          onChange={setResult}
          options={[
            { id: "all", label: "All" },
            { id: "makes", label: "Makes" },
            { id: "misses", label: "Misses" },
          ]}
        />
        {filtered && (
          <button
            onClick={() => {
              setPlayer("");
              setGame("");
              setPeriod("");
              setResult("all");
            }}
            className="text-sm text-[var(--brand)] hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label="View" value={view} onChange={setView} options={VIEWS} strong />
        <div className="font-mono text-sm tabular-nums text-zinc-600 dark:text-zinc-400">{summaryText}</div>
      </div>

      <div ref={chartRef} className="relative mx-auto max-w-2xl overflow-hidden rounded-xl shadow-sm">
        <Court
          rule={rule}
          shots={
            view === "shots" ? visible.map((s) => ({ id: s.id, x_ft: s.x, y_ft: s.y, made: s.made })) : []
          }
        >
          {view === "zones" && <ZoneLayer stats={zoneData} rule={rule} mode={result === "all" ? "efficiency" : "frequency"} />}
          {view === "heat" && <HeatLayer shots={visible} />}
        </Court>
        {shots.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-zinc-300">
            {emptyText}
          </div>
        )}
        {shots.length > 0 && visible.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-zinc-300">
            No shots match these filters.
          </div>
        )}
      </div>

      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2">
        {legend.kind === "dots" ? <CourtLegend /> : <GradientLegend {...legend} />}
        {visible.length > 0 && (
          <ExportButtons
            getSvg={() => chartRef.current?.querySelector("svg") ?? null}
            title={exportTitle ?? "Shot chart"}
            subtitle={filterText}
            summary={summaryText}
            legend={legend}
          />
        )}
      </div>

      {view === "zones" && visible.length > 0 && <ZoneTable stats={zoneData} rule={rule} mode={result === "all" ? "efficiency" : "frequency"} />}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  strong,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
  strong?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded px-3 py-1 text-sm font-medium ${
            value === o.id
              ? strong
                ? "bg-[var(--brand)] text-[var(--brand-text)]"
                : "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900"
              : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const noopSubscribe = () => () => {};

/** "Download PNG", plus "Share" where the browser can share image files (most phones). */
function ExportButtons({
  getSvg,
  title,
  subtitle,
  summary,
  legend,
}: {
  getSvg: () => SVGSVGElement | null;
  title: string;
  subtitle: string;
  summary: string;
  legend: ExportLegend;
}) {
  const canShare = useSyncExternalStore(noopSubscribe, canShareFiles, () => false);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "download" | "share") {
    const svg = getSvg();
    if (!svg) return;
    setBusy(kind);
    setError(null);
    try {
      const blob = await chartToPng(svg, {
        title,
        subtitle,
        summary,
        legend,
        footer: `${window.location.host}${window.location.pathname}`,
      });
      const filename = `${slugify(`${title} ${subtitle}`) || "shot-chart"}.png`;
      if (kind === "share" && (await shareBlob(blob, filename, `${title} · ${subtitle}`))) return;
      downloadBlob(blob, filename);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not export the chart.");
    } finally {
      setBusy(null);
    }
  }

  const btn =
    "inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-300 px-3 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900";
  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      {error && (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      )}
      {canShare && (
        <button onClick={() => run("share")} disabled={busy !== null} className={btn}>
          {busy === "share" ? "Preparing…" : "Share"}
        </button>
      )}
      <button onClick={() => run("download")} disabled={busy !== null} className={btn}>
        {busy === "download" ? "Preparing…" : "Download PNG"}
      </button>
    </div>
  );
}

function GradientLegend({ left, right, stops, note }: { left: string; right: string; stops: string[]; note: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
      <span className="flex items-center gap-1.5">
        {left}
        <span className="inline-block h-2.5 w-28 rounded-full" style={{ background: `linear-gradient(to right, ${stops.join(", ")})` }} />
        {right}
      </span>
      <span>{note}</span>
    </div>
  );
}

// ---------- Zone chart ----------

type ZoneMode = "efficiency" | "frequency";

function zoneFill(stat: ZoneStat, zone: ZoneId, rule: ThreePointRule, mode: ZoneMode, total: number) {
  if (stat.fga === 0) return "rgba(255,255,255,0.04)";
  return mode === "efficiency" ? heatColor(stat.fgm / stat.fga, zoneBaseline(zone, rule)) : frequencyColor(stat.fga / total);
}

function ZoneLayer({ stats, rule, mode }: { stats: Record<ZoneId, ZoneStat>; rule: ThreePointRule; mode: ZoneMode }) {
  const paths = useMemo(() => zonePaths(rule), [rule]);
  const total = ZONES.reduce((n, z) => n + stats[z.id].fga, 0);
  return (
    <g>
      {ZONES.map((z) => {
        const s = stats[z.id];
        return (
          <path
            key={z.id}
            d={paths[z.id].d}
            fillRule="evenodd"
            fill={zoneFill(s, z.id, rule, mode, total)}
            fillOpacity={s.fga === 0 ? 1 : s.fga < 3 ? 0.45 : 0.8}
            stroke="#161616"
            strokeWidth={0.25}
          >
            <title>{`${z.label}: ${s.fgm}/${s.fga}${mode === "efficiency" ? ` (${pct(s.fgm, s.fga)}%)` : ""}`}</title>
          </path>
        );
      })}
      <g pointerEvents="none" textAnchor="middle" fontFamily="var(--font-geist-sans), system-ui, sans-serif">
        {ZONES.map((z) => {
          const s = stats[z.id];
          const { x, y } = paths[z.id].label;
          const small = z.id.startsWith("corner");
          const fs = small ? 1.15 : 1.5;
          const svgY = COURT_LENGTH - y;
          const line2 =
            s.fga === 0 ? "" : mode === "efficiency" ? `${pct(s.fgm, s.fga)}%` : `${Math.round((s.fga / total) * 100)}%`;
          return (
            <text
              key={z.id}
              x={Math.min(Math.max(x, 2), COURT_WIDTH - 2)}
              y={svgY}
              fontSize={fs}
              fontWeight={700}
              fill="#ffffff"
              stroke="rgba(0,0,0,0.75)"
              strokeWidth={0.28}
              paintOrder="stroke"
            >
              <tspan x={Math.min(Math.max(x, 2), COURT_WIDTH - 2)} dy={line2 ? -fs * 0.15 : fs * 0.35}>
                {mode === "efficiency" ? `${s.fgm}/${s.fga}` : s.fga}
              </tspan>
              {line2 && (
                <tspan x={Math.min(Math.max(x, 2), COURT_WIDTH - 2)} dy={fs * 1.05} fontWeight={500}>
                  {line2}
                </tspan>
              )}
            </text>
          );
        })}
      </g>
    </g>
  );
}

function ZoneTable({ stats, rule, mode }: { stats: Record<ZoneId, ZoneStat>; rule: ThreePointRule; mode: ZoneMode }) {
  const total = ZONES.reduce((n, z) => n + stats[z.id].fga, 0);
  return (
    <div className="mx-auto max-w-2xl overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-[11px] uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
          <tr>
            <th className="px-3 py-1.5">Zone</th>
            <th className="px-3 py-1.5 text-right">{mode === "efficiency" ? "FGM/FGA" : "Shots"}</th>
            <th className="px-3 py-1.5 text-right">{mode === "efficiency" ? "FG%" : "Share"}</th>
            {mode === "efficiency" && <th className="px-3 py-1.5 text-right">vs. avg</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 font-mono tabular-nums dark:divide-zinc-800">
          {ZONES.map((z) => {
            const s = stats[z.id];
            const diff = s.fga ? (s.fgm / s.fga - zoneBaseline(z.id, rule)) * 100 : null;
            return (
              <tr key={z.id}>
                <td className="px-3 py-1.5 font-sans">
                  <span
                    className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle"
                    style={{ background: zoneFill(s, z.id, rule, mode, total) }}
                  />
                  {z.label}
                </td>
                <td className="px-3 py-1.5 text-right">{mode === "efficiency" ? `${s.fgm}/${s.fga}` : s.fga}</td>
                <td className="px-3 py-1.5 text-right">
                  {mode === "efficiency" ? pct(s.fgm, s.fga) : total ? `${((s.fga / total) * 100).toFixed(1)}` : "—"}
                </td>
                {mode === "efficiency" && (
                  <td
                    className={`px-3 py-1.5 text-right ${diff == null ? "" : diff >= 0 ? "text-red-600" : "text-blue-600"}`}
                  >
                    {diff == null ? "—" : `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}`}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Dot-density heat layer ----------

const HEAT_STOPS = [
  { at: 0, color: "rgba(59,130,246,0)" },
  { at: 0.15, color: "rgba(59,130,246,0.55)" },
  { at: 0.4, color: "rgba(34,197,94,0.7)" },
  { at: 0.65, color: "rgba(250,204,21,0.8)" },
  { at: 0.85, color: "rgba(249,115,22,0.85)" },
  { at: 1, color: "rgba(220,38,38,0.9)" },
];

function parseRgba(c: string) {
  return c.match(/[\d.]+/g)!.map(Number);
}
const HEAT_RGBA = HEAT_STOPS.map((s) => ({ at: s.at, c: parseRgba(s.color) }));

function heatRamp(t: number) {
  for (let i = 1; i < HEAT_RGBA.length; i++) {
    const a = HEAT_RGBA[i - 1];
    const b = HEAT_RGBA[i];
    if (t <= b.at) {
      const k = (t - a.at) / (b.at - a.at);
      const c = a.c.map((v, j) => v + (b.c[j] - v) * k);
      return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${c[3].toFixed(3)})`;
    }
  }
  return HEAT_STOPS.at(-1)!.color;
}

const CELL = 1; // ft
const SIGMA = 2.2; // ft, Gaussian kernel

/** Kernel density of shot locations on a 1 ft grid, normalised to 0–1. */
function density(shots: { x: number; y: number }[]) {
  const cols = COURT_WIDTH / CELL;
  const rows = Math.ceil(COURT_LENGTH / CELL);
  const grid = new Float32Array(cols * rows);
  const reach = Math.ceil((SIGMA * 3) / CELL);
  const k = 1 / (2 * SIGMA * SIGMA);
  for (const s of shots) {
    const ci = Math.floor(s.x / CELL);
    const cj = Math.floor(s.y / CELL);
    for (let j = Math.max(0, cj - reach); j <= Math.min(rows - 1, cj + reach); j++) {
      for (let i = Math.max(0, ci - reach); i <= Math.min(cols - 1, ci + reach); i++) {
        const dx = (i + 0.5) * CELL - s.x;
        const dy = (j + 0.5) * CELL - s.y;
        grid[j * cols + i] += Math.exp(-(dx * dx + dy * dy) * k);
      }
    }
  }
  let max = 0;
  for (const v of grid) if (v > max) max = v;
  return { grid, cols, rows, max };
}

function HeatLayer({ shots }: { shots: { x: number; y: number }[] }) {
  const filterId = `heat-blur-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const cells = useMemo(() => {
    const { grid, cols, rows, max } = density(shots);
    if (!max) return [];
    const out: { x: number; y: number; fill: string }[] = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const t = grid[j * cols + i] / max;
        if (t < 0.04) continue;
        out.push({ x: i * CELL, y: COURT_LENGTH - (j + 1) * CELL, fill: heatRamp(t) });
      }
    }
    return out;
  }, [shots]);

  return (
    <g pointerEvents="none">
      <defs>
        <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={0.7} />
        </filter>
      </defs>
      <g filter={`url(#${filterId})`}>
        {cells.map((c) => (
          <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={CELL + 0.02} height={CELL + 0.02} fill={c.fill} />
        ))}
      </g>
    </g>
  );
}
