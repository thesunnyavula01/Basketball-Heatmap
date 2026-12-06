"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Court, CourtLegend, type CourtShot } from "@/components/court";
import { createClient } from "@/lib/supabase/client";
import { isThreePointer, shotDistanceFt, type ThreePointRule } from "@/lib/court";
import { boxScore, periodLabel } from "@/lib/stats";

type Shot = {
  id: string;
  player_id: string;
  x_ft: number;
  y_ft: number;
  made: boolean;
  is_three: boolean;
  period: number;
  created_at: string;
  saving?: boolean;
};
type FreeThrow = { id: string; player_id: string; made: boolean; period: number; created_at: string; saving?: boolean };
type Player = { id: string; name: string; short: string; number: number | null };
type Status = "scheduled" | "live" | "final";
type UndoEntry = { table: "shots" | "free_throws"; id: string; label: string };

const SHOT_COLS = "id, player_id, x_ft, y_ft, made, is_three, period, created_at";
const FT_COLS = "id, player_id, made, period, created_at";

const toShot = (r: Record<string, unknown>): Shot => ({
  id: String(r.id),
  player_id: String(r.player_id),
  x_ft: Number(r.x_ft),
  y_ft: Number(r.y_ft),
  made: Boolean(r.made),
  is_three: Boolean(r.is_three),
  period: Number(r.period),
  created_at: String(r.created_at),
});
const toFt = (r: Record<string, unknown>): FreeThrow => ({
  id: String(r.id),
  player_id: String(r.player_id),
  made: Boolean(r.made),
  period: Number(r.period),
  created_at: String(r.created_at),
});

function upsertById<T extends { id: string }>(list: T[], row: T): T[] {
  return list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row];
}

export function ShotTracker({
  game,
  teamName,
  rule,
  players,
  initialShots,
  initialFreeThrows,
}: {
  game: { id: string; opponent: string; home_away: string; status: Status; opp_score: number };
  teamName: string;
  rule: ThreePointRule;
  players: Player[];
  initialShots: Shot[];
  initialFreeThrows: FreeThrow[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [shots, setShots] = useState<Shot[]>(initialShots);
  const [fts, setFts] = useState<FreeThrow[]>(initialFreeThrows);
  const [period, setPeriod] = useState(() =>
    Math.max(1, ...initialShots.map((s) => s.period), ...initialFreeThrows.map((f) => f.period)),
  );
  const [playerId, setPlayerId] = useState<string | null>(
    () => [...initialShots].sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)?.player_id ?? null,
  );
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [oppScore, setOppScore] = useState(game.opp_score);
  const [status, setStatus] = useState<Status>(game.status);
  const [thisPeriodOnly, setThisPeriodOnly] = useState(false);
  const [toast, setToast] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [connection, setConnection] = useState<"connecting" | "live" | "offline">("connecting");
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const label = (id: string) => {
    const p = playerById.get(id);
    return p ? `${p.number != null ? `#${p.number} ` : ""}${p.short}` : "Unknown";
  };

  const { byPlayer, total } = useMemo(() => boxScore(shots, fts), [shots, fts]);

  const flash = useCallback((kind: "error" | "info", text: string) => {
    setToast({ kind, text });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.kind === "error" ? 6000 : 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // ---------- Realtime: keep every open device in sync ----------
  useEffect(() => {
    const channel = supabase
      .channel(`track-${game.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shots", filter: `game_id=eq.${game.id}` }, (p) => {
        if (p.eventType === "DELETE") setShots((l) => l.filter((s) => s.id !== (p.old as { id: string }).id));
        else setShots((l) => upsertById(l, toShot(p.new)));
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "free_throws", filter: `game_id=eq.${game.id}` },
        (p) => {
          if (p.eventType === "DELETE") setFts((l) => l.filter((f) => f.id !== (p.old as { id: string }).id));
          else setFts((l) => upsertById(l, toFt(p.new)));
        },
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${game.id}` }, (p) => {
        const row = p.new as { opp_score: number | null; status: Status };
        setOppScore(row.opp_score ?? 0);
        setStatus(row.status);
      })
      .subscribe((s) =>
        setConnection(s === "SUBSCRIBED" ? "live" : s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED" ? "offline" : "connecting"),
      );
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, game.id]);

  // ---------- Keep games.team_score in step with logged points ----------
  const syncedPts = useRef(total.pts);
  useEffect(() => {
    if (total.pts === syncedPts.current) return;
    const t = setTimeout(async () => {
      const { error } = await supabase.from("games").update({ team_score: total.pts }).eq("id", game.id);
      if (!error) syncedPts.current = total.pts;
    }, 800);
    return () => clearTimeout(t);
  }, [total.pts, supabase, game.id]);

  async function ensureLive() {
    if (status !== "scheduled") return;
    setStatus("live");
    await supabase.from("games").update({ status: "live" }).eq("id", game.id);
  }

  // ---------- Logging ----------
  async function logShot(made: boolean) {
    if (!pending || !playerId) return;
    const { x, y } = pending;
    const tempId = `temp-${crypto.randomUUID()}`;
    const optimistic: Shot = {
      id: tempId,
      player_id: playerId,
      x_ft: x,
      y_ft: y,
      made,
      is_three: isThreePointer(x, y, rule),
      period,
      created_at: new Date().toISOString(),
      saving: true,
    };
    setShots((l) => [...l, optimistic]);
    setPending(null);
    void ensureLive();

    const { data, error } = await supabase
      .from("shots")
      .insert({ game_id: game.id, player_id: playerId, x_ft: x, y_ft: y, made, period })
      .select(SHOT_COLS)
      .single();
    if (error || !data) {
      setShots((l) => l.filter((s) => s.id !== tempId));
      flash("error", `Shot not saved: ${error?.message ?? "no response"}. Check your connection and try again.`);
      return;
    }
    const row = toShot(data);
    setShots((l) => upsertById(l.filter((s) => s.id !== tempId), row));
    setUndoStack((u) => [
      ...u,
      { table: "shots", id: row.id, label: `${label(row.player_id)} ${row.is_three ? "3PT" : "2PT"} ${row.made ? "make" : "miss"}` },
    ]);
  }

  async function logFreeThrow(made: boolean) {
    if (!playerId) return;
    const tempId = `temp-${crypto.randomUUID()}`;
    setFts((l) => [...l, { id: tempId, player_id: playerId, made, period, created_at: new Date().toISOString(), saving: true }]);
    void ensureLive();

    const { data, error } = await supabase
      .from("free_throws")
      .insert({ game_id: game.id, player_id: playerId, made, period })
      .select(FT_COLS)
      .single();
    if (error || !data) {
      setFts((l) => l.filter((f) => f.id !== tempId));
      flash("error", `Free throw not saved: ${error?.message ?? "no response"}.`);
      return;
    }
    const row = toFt(data);
    setFts((l) => upsertById(l.filter((f) => f.id !== tempId), row));
    setUndoStack((u) => [...u, { table: "free_throws", id: row.id, label: `${label(row.player_id)} FT ${row.made ? "make" : "miss"}` }]);
  }

  async function removeRow(table: "shots" | "free_throws", id: string) {
    const snapshotShots = shots;
    const snapshotFts = fts;
    if (table === "shots") setShots((l) => l.filter((s) => s.id !== id));
    else setFts((l) => l.filter((f) => f.id !== id));
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) {
      setShots(snapshotShots);
      setFts(snapshotFts);
      flash("error", `Couldn't delete: ${error.message}`);
      return false;
    }
    setUndoStack((u) => u.filter((e) => e.id !== id));
    return true;
  }

  async function undo() {
    const last = undoStack.at(-1);
    if (!last) return;
    if (await removeRow(last.table, last.id)) flash("info", `Undid: ${last.label}`);
  }

  async function updateShot(id: string, patch: Partial<Pick<Shot, "made" | "player_id" | "period">>) {
    const before = shots.find((s) => s.id === id);
    if (!before) return;
    setShots((l) => l.map((s) => (s.id === id ? { ...s, ...patch, saving: true } : s)));
    const { data, error } = await supabase.from("shots").update(patch).eq("id", id).select(SHOT_COLS).single();
    if (error || !data) {
      setShots((l) => l.map((s) => (s.id === id ? before : s)));
      flash("error", `Couldn't update the shot: ${error?.message ?? "no response"}`);
      return;
    }
    setShots((l) => upsertById(l, toShot(data)));
  }

  async function adjustOpp(delta: number) {
    const next = Math.max(0, oppScore + delta);
    setOppScore(next);
    void ensureLive();
    const { error } = await supabase.from("games").update({ opp_score: next }).eq("id", game.id);
    if (error) {
      setOppScore(oppScore);
      flash("error", `Opponent score not saved: ${error.message}`);
    }
  }

  async function endGame() {
    if (!window.confirm(`End the game at ${total.pts}-${oppScore}? You can still fix shots afterwards.`)) return;
    setStatus("final");
    const { error } = await supabase
      .from("games")
      .update({ status: "final", team_score: total.pts, opp_score: oppScore })
      .eq("id", game.id);
    if (error) {
      setStatus("live");
      flash("error", `Couldn't end the game: ${error.message}`);
    } else {
      syncedPts.current = total.pts;
      flash("info", "Game marked final.");
    }
  }

  // ---------- Court interactions ----------
  function onCourtClick(pt: { x: number; y: number }) {
    setEditingId(null);
    setPending(pt);
  }
  function onShotClick(id: string) {
    if (id.startsWith("temp-")) return;
    setPending(null);
    setEditingId((cur) => (cur === id ? null : id));
  }
  function onPlayerTap(id: string) {
    if (editingId) {
      void updateShot(editingId, { player_id: id });
      return;
    }
    setPlayerId(id);
  }

  const editing = editingId ? shots.find((s) => s.id === editingId) : undefined;
  const visibleShots: CourtShot[] = shots
    .filter((s) => !thisPeriodOnly || s.period === period)
    .map((s) => ({ ...s, faded: s.saving, highlighted: s.id === editingId }));
  const maxPeriod = Math.max(4, period, ...shots.map((s) => s.period), ...fts.map((f) => f.period));
  const pendingThree = pending ? isThreePointer(pending.x, pending.y, rule) : false;
  const activePlayer = editing ? editing.player_id : playerId;

  return (
    <div className="space-y-3">
      {/* Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--brand)] px-4 py-3 text-[var(--brand-text)] shadow">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="text-xs uppercase opacity-80">{teamName}</div>
            <div className="font-mono text-4xl font-black tabular-nums">{total.pts}</div>
          </div>
          <div className="text-lg opacity-70">–</div>
          <div className="text-center">
            <div className="text-xs uppercase opacity-80">
              {game.home_away === "away" ? "@ " : ""}
              {game.opponent}
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => adjustOpp(-1)} className="h-8 w-8 rounded-md bg-white/15 font-bold hover:bg-white/25" aria-label="Opponent minus 1">
                −
              </button>
              <span className="w-14 font-mono text-4xl font-black tabular-nums">{oppScore}</span>
              {[1, 2, 3].map((n) => (
                <button key={n} onClick={() => adjustOpp(n)} className="h-8 w-9 rounded-md bg-white/15 text-sm font-bold hover:bg-white/25">
                  +{n}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="flex items-center gap-1.5" title="Realtime sync with other devices">
            <span
              className={`h-2.5 w-2.5 rounded-full ${connection === "live" ? "bg-emerald-400" : connection === "offline" ? "bg-red-500" : "bg-amber-400"}`}
            />
            {connection === "live" ? "Synced" : connection === "offline" ? "Offline" : "Connecting"}
          </span>
          <span className="rounded bg-white/15 px-2 py-0.5 font-semibold uppercase">{status}</span>
          {status !== "final" ? (
            <button onClick={endGame} className="rounded-md bg-white px-3 py-1.5 font-semibold text-zinc-900 hover:bg-zinc-100">
              End game
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
        {/* Court */}
        <section className="space-y-2 rounded-xl bg-white p-2 shadow-sm dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap gap-1" role="group" aria-label="Period">
              {Array.from({ length: maxPeriod }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`h-9 min-w-11 rounded-md px-2 text-sm font-bold ${
                    p === period ? "bg-[var(--brand)] text-[var(--brand-text)]" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                  }`}
                >
                  {periodLabel(p)}
                </button>
              ))}
              {maxPeriod < 8 && (
                <button
                  onClick={() => setPeriod(maxPeriod + 1)}
                  className="h-9 rounded-md bg-zinc-100 px-2 text-sm font-medium hover:bg-zinc-200 dark:bg-zinc-800"
                  title="Add overtime"
                >
                  + OT
                </button>
              )}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-zinc-500">
              <input type="checkbox" checked={thisPeriodOnly} onChange={(e) => setThisPeriodOnly(e.target.checked)} />
              {periodLabel(period)} only
            </label>
          </div>
          <Court rule={rule} shots={visibleShots} marker={pending} onCourtClick={onCourtClick} onShotClick={onShotClick} className="rounded-lg" />
          <div className="flex items-center justify-between px-1">
            <CourtLegend />
            <span className="text-xs text-zinc-500">Tap the court to log a shot · tap a dot to edit it</span>
          </div>
        </section>

        {/* Controls */}
        <section className="space-y-3">
          <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-zinc-900">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {editing ? "Tap a player to reassign this shot" : "Shooter"}
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
              {players.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onPlayerTap(p.id)}
                  className={`flex h-14 flex-col items-center justify-center rounded-lg border text-center leading-tight ${
                    p.id === activePlayer
                      ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-text)]"
                      : "border-zinc-200 bg-zinc-50 hover:border-[var(--brand)] dark:border-zinc-700 dark:bg-zinc-800"
                  }`}
                  title={p.name}
                >
                  <span className="font-mono text-lg font-black">{p.number ?? "–"}</span>
                  <span className="w-full truncate px-1 text-[10px]">{p.short.split(" ").slice(1).join(" ")}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Context actions */}
          <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-zinc-900">
            {pending ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">
                    {pendingThree ? "3PT" : "2PT"} · {shotDistanceFt(pending.x, pending.y).toFixed(0)} ft · {periodLabel(period)}
                  </span>
                  <span className="text-zinc-500">{playerId ? label(playerId) : "Pick a shooter"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={!playerId}
                    onClick={() => logShot(true)}
                    className="h-16 rounded-lg bg-emerald-600 text-xl font-black text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    MAKE
                  </button>
                  <button
                    disabled={!playerId}
                    onClick={() => logShot(false)}
                    className="h-16 rounded-lg bg-zinc-700 text-xl font-black text-white hover:bg-zinc-800 disabled:opacity-40"
                  >
                    MISS
                  </button>
                </div>
                <button onClick={() => setPending(null)} className="w-full py-1 text-sm text-zinc-500 hover:underline">
                  Cancel
                </button>
              </div>
            ) : editing ? (
              <div className="space-y-2">
                <div className="text-sm">
                  <span className="font-semibold">Editing:</span> {label(editing.player_id)} · {editing.is_three ? "3PT" : "2PT"}{" "}
                  {editing.made ? "make" : "miss"} · {periodLabel(editing.period)}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => updateShot(editing.id, { made: !editing.made })}
                    className="h-11 rounded-lg border border-zinc-300 font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    Change to {editing.made ? "miss" : "make"}
                  </button>
                  {editing.period !== period ? (
                    <button
                      onClick={() => updateShot(editing.id, { period })}
                      className="h-11 rounded-lg border border-zinc-300 font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      Move to {periodLabel(period)}
                    </button>
                  ) : (
                    <button
                      onClick={async () => {
                        if (await removeRow("shots", editing.id)) setEditingId(null);
                      }}
                      className="h-11 rounded-lg border border-red-300 font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      Delete shot
                    </button>
                  )}
                </div>
                {editing.period !== period && (
                  <button
                    onClick={async () => {
                      if (await removeRow("shots", editing.id)) setEditingId(null);
                    }}
                    className="w-full py-1 text-sm text-red-600 hover:underline"
                  >
                    Delete shot
                  </button>
                )}
                <button onClick={() => setEditingId(null)} className="w-full py-1 text-sm text-zinc-500 hover:underline">
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-sm text-zinc-500">
                  Free throw for <span className="font-semibold text-zinc-900 dark:text-zinc-100">{playerId ? label(playerId) : "— pick a player —"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={!playerId}
                    onClick={() => logFreeThrow(true)}
                    className="h-12 rounded-lg bg-emerald-600 font-bold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    FT make
                  </button>
                  <button
                    disabled={!playerId}
                    onClick={() => logFreeThrow(false)}
                    className="h-12 rounded-lg bg-zinc-700 font-bold text-white hover:bg-zinc-800 disabled:opacity-40"
                  >
                    FT miss
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={undo}
              disabled={undoStack.length === 0}
              className="mt-3 w-full rounded-lg border border-zinc-300 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              ↶ Undo{undoStack.length ? `: ${undoStack.at(-1)!.label}` : ""}
            </button>
          </div>

          {toast && (
            <div
              role={toast.kind === "error" ? "alert" : "status"}
              className={`rounded-lg px-3 py-2 text-sm ${
                toast.kind === "error" ? "bg-red-600 text-white" : "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900"
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* Live box score */}
          <div className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-zinc-900">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-[11px] uppercase tracking-wide text-zinc-500 dark:bg-zinc-800">
                <tr>
                  <th className="px-3 py-1.5">Player</th>
                  <th className="px-2 py-1.5 text-right">FG</th>
                  <th className="px-2 py-1.5 text-right">3PT</th>
                  <th className="px-2 py-1.5 text-right">FT</th>
                  <th className="px-3 py-1.5 text-right">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 font-mono tabular-nums dark:divide-zinc-800">
                {players
                  .filter((p) => byPlayer.has(p.id))
                  .map((p) => {
                    const l = byPlayer.get(p.id)!;
                    return (
                      <tr key={p.id}>
                        <td className="truncate px-3 py-1.5 font-sans">{label(p.id)}</td>
                        <td className="px-2 py-1.5 text-right">{l.fgm}-{l.fga}</td>
                        <td className="px-2 py-1.5 text-right">{l.fg3m}-{l.fg3a}</td>
                        <td className="px-2 py-1.5 text-right">{l.ftm}-{l.fta}</td>
                        <td className="px-3 py-1.5 text-right font-bold">{l.pts}</td>
                      </tr>
                    );
                  })}
                <tr className="bg-zinc-50 font-bold dark:bg-zinc-800">
                  <td className="px-3 py-1.5 font-sans">Team</td>
                  <td className="px-2 py-1.5 text-right">{total.fgm}-{total.fga}</td>
                  <td className="px-2 py-1.5 text-right">{total.fg3m}-{total.fg3a}</td>
                  <td className="px-2 py-1.5 text-right">{total.ftm}-{total.fta}</td>
                  <td className="px-3 py-1.5 text-right">{total.pts}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
