"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Court, CourtLegend, type CourtShot } from "@/components/court";
import { createClient } from "@/lib/supabase/client";
import { isThreePointer, shotDistanceFt, type ThreePointRule } from "@/lib/court";
import { boxScore, periodLabel } from "@/lib/stats";
import {
  currentView,
  pendingCount,
  toFt,
  toShot,
  TrackerStore,
  type Base,
  type FreeThrow,
  type Op,
  type Shot,
  type ShotPatch,
  type Status,
} from "@/lib/tracker-store";

type Player = { id: string; name: string; short: string; number: number | null };
type UndoEntry = { table: "shots" | "free_throws"; id: string; label: string };

function describeRejected(op: Op) {
  switch (op.kind) {
    case "insert-shot":
      return "A shot";
    case "insert-ft":
      return "A free throw";
    case "update-shot":
      return "A shot edit";
    case "delete":
      return "A delete";
    case "game":
      return "A score or status change";
  }
}

export function ShotTracker({
  game,
  teamId,
  editHref,
  teamName,
  rule,
  players,
  initialShots,
  initialFreeThrows,
  renderedAt,
}: {
  game: { id: string; opponent: string; home_away: string; status: Status; opp_score: number; team_score: number | null };
  teamId: string;
  /** This page's URL in edit mode (sign-in return link, upload banner) */
  editHref: string;
  teamName: string;
  rule: ThreePointRule;
  players: Player[];
  initialShots: Shot[];
  initialFreeThrows: FreeThrow[];
  /** Server time this page was rendered (ms) */
  renderedAt: number;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [toast, setToast] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const flash = useCallback((kind: "error" | "info", text: string) => {
    setToast({ kind, text });
  }, []);

  // Offline-first store: changes are saved on this device, then uploaded in order
  const [initialBase] = useState<Base>(() => ({
    shots: initialShots,
    fts: initialFreeThrows,
    game: { opp_score: game.opp_score, team_score: game.team_score, status: game.status },
  }));
  const [store] = useState(
    () =>
      new TrackerStore(
        supabase,
        game.id,
        initialBase,
        renderedAt,
        (message, op) => flash("error", `${describeRejected(op)} was rejected by the server and removed: ${message}`),
        { teamId, href: editHref },
      ),
  );
  const [serverSnapshot] = useState(() => ({
    base: initialBase,
    outbox: [],
    offline: false,
    syncing: false,
    needsSignIn: false,
    lastSyncedAt: null,
  }));
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, () => serverSnapshot);
  const view = useMemo(() => currentView(snap), [snap]);
  const { shots, fts, pendingIds } = view;
  const oppScore = view.game.opp_score;
  const status = view.game.status;
  const queued = pendingCount(snap.outbox);

  const [period, setPeriod] = useState(() =>
    Math.max(1, ...initialShots.map((s) => s.period), ...initialFreeThrows.map((f) => f.period)),
  );
  const [playerId, setPlayerId] = useState<string | null>(
    () => [...initialShots].sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)?.player_id ?? null,
  );
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Next court tap moves the shot being edited
  const [moving, setMoving] = useState(false);
  const [thisPeriodOnly, setThisPeriodOnly] = useState(false);
  const [connection, setConnection] = useState<"connecting" | "live" | "offline">("connecting");
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const label = (id: string) => {
    const p = playerById.get(id);
    return p ? `${p.number != null ? `#${p.number} ` : ""}${p.short}` : "Unknown";
  };

  const { byPlayer, total } = useMemo(() => boxScore(shots, fts), [shots, fts]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.kind === "error" ? 8000 : 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // ---------- Start uploading; Realtime keeps every open device in sync ----------
  useEffect(() => {
    store.start();
    const channel = supabase
      .channel(`track-${game.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shots", filter: `game_id=eq.${game.id}` }, (p) => {
        if (p.eventType === "DELETE") store.applyRemote({ qid: "", kind: "delete", table: "shots", id: (p.old as { id: string }).id });
        else store.applyRemote({ qid: "", kind: "insert-shot", row: toShot(p.new) });
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "free_throws", filter: `game_id=eq.${game.id}` },
        (p) => {
          if (p.eventType === "DELETE")
            store.applyRemote({ qid: "", kind: "delete", table: "free_throws", id: (p.old as { id: string }).id });
          else store.applyRemote({ qid: "", kind: "insert-ft", row: toFt(p.new) });
        },
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${game.id}` }, (p) => {
        const row = p.new as { opp_score: number | null; team_score: number | null; status: Status };
        store.applyRemote({ qid: "", kind: "game", patch: { opp_score: row.opp_score ?? 0, team_score: row.team_score, status: row.status } });
      })
      .subscribe((s) => {
        setConnection(s === "SUBSCRIBED" ? "live" : s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED" ? "offline" : "connecting");
        // (Re)connected: upload anything queued and catch up on changes missed while away
        if (s === "SUBSCRIBED") store.sync({ refresh: true });
      });
    return () => {
      store.stop();
      supabase.removeChannel(channel);
    };
  }, [store, supabase, game.id]);

  // ---------- Keep games.team_score in step with logged points ----------
  // A finished game whose final score was typed in (not fully tracked) keeps it
  const [scoreFollowsShots] = useState(() => {
    if (game.status !== "final" || game.team_score == null) return true;
    return boxScore(initialShots, initialFreeThrows).total.pts === game.team_score;
  });
  useEffect(() => {
    if (!scoreFollowsShots) return;
    if (total.pts === view.game.team_score || (total.pts === 0 && view.game.team_score == null)) return;
    const t = setTimeout(() => store.enqueue({ kind: "game", patch: { team_score: total.pts } }), 800);
    return () => clearTimeout(t);
  }, [total.pts, view.game.team_score, store, scoreFollowsShots]);

  function ensureLive() {
    if (status === "scheduled") store.enqueue({ kind: "game", patch: { status: "live" } });
  }

  // ---------- Logging (saved on this device first, uploaded in order) ----------
  function logShot(made: boolean) {
    if (!pending || !playerId) return;
    const { x, y } = pending;
    const row: Shot = {
      id: crypto.randomUUID(),
      player_id: playerId,
      x_ft: x,
      y_ft: y,
      made,
      is_three: isThreePointer(x, y, rule),
      period,
      created_at: new Date().toISOString(),
    };
    store.enqueue({ kind: "insert-shot", row });
    setPending(null);
    ensureLive();
    setUndoStack((u) => [
      ...u,
      { table: "shots", id: row.id, label: `${label(row.player_id)} ${row.is_three ? "3PT" : "2PT"} ${row.made ? "make" : "miss"}` },
    ]);
  }

  function logFreeThrow(made: boolean) {
    if (!playerId) return;
    const row: FreeThrow = { id: crypto.randomUUID(), player_id: playerId, made, period, created_at: new Date().toISOString() };
    store.enqueue({ kind: "insert-ft", row });
    ensureLive();
    setUndoStack((u) => [...u, { table: "free_throws", id: row.id, label: `${label(row.player_id)} FT ${row.made ? "make" : "miss"}` }]);
  }

  function removeRow(table: "shots" | "free_throws", id: string) {
    store.enqueue({ kind: "delete", table, id });
    setUndoStack((u) => u.filter((e) => e.id !== id));
    return true;
  }

  function undo() {
    const last = undoStack.at(-1);
    if (!last) return;
    if (removeRow(last.table, last.id)) flash("info", `Undid: ${last.label}`);
  }

  function updateShot(id: string, patch: ShotPatch) {
    if (!shots.some((s) => s.id === id)) return;
    store.enqueue({ kind: "update-shot", id, patch });
  }

  function adjustOpp(delta: number) {
    store.enqueue({ kind: "game", patch: { opp_score: Math.max(0, oppScore + delta) } });
    ensureLive();
  }

  function endGame() {
    if (!window.confirm(`End the game at ${total.pts}-${oppScore}? You can still fix shots afterwards.`)) return;
    store.enqueue({ kind: "game", patch: { status: "final", team_score: total.pts, opp_score: oppScore } });
    flash("info", snap.offline ? "Game marked final on this device. It will upload when the connection is back." : "Game marked final.");
  }

  // ---------- Court interactions ----------
  function onCourtClick(pt: { x: number; y: number }) {
    if (moving && editingId) {
      updateShot(editingId, { x_ft: pt.x, y_ft: pt.y, is_three: isThreePointer(pt.x, pt.y, rule) });
      setMoving(false);
      return;
    }
    setEditingId(null);
    setMoving(false);
    setPending(pt);
  }
  function onShotClick(id: string) {
    setPending(null);
    setMoving(false);
    setEditingId((cur) => (cur === id ? null : id));
  }
  function onPlayerTap(id: string) {
    if (editingId) {
      updateShot(editingId, { player_id: id });
      return;
    }
    setPlayerId(id);
  }

  const editing = editingId ? shots.find((s) => s.id === editingId) : undefined;
  const visibleShots: CourtShot[] = shots
    .filter((s) => !thisPeriodOnly || s.period === period)
    .map((s) => ({ ...s, faded: pendingIds.has(s.id), highlighted: s.id === editingId }));
  const maxPeriod = Math.max(4, period, ...shots.map((s) => s.period), ...fts.map((f) => f.period));
  const pendingThree = pending ? isThreePointer(pending.x, pending.y, rule) : false;
  const activePlayer = editing ? editing.player_id : playerId;

  // One status light for saving + live sync
  const sync =
    snap.needsSignIn
      ? { color: "bg-red-500", text: `Sign in to upload ${queued || ""}`.trim() }
      : snap.offline && queued
      ? { color: "bg-red-500", text: `Offline · ${queued} on this device` }
      : snap.offline
        ? { color: "bg-red-500", text: "Offline" }
        : queued
          ? { color: "bg-amber-400 animate-pulse", text: `Saving ${queued}…` }
          : connection === "live"
            ? { color: "bg-emerald-400", text: "All saved" }
            : { color: "bg-amber-400", text: "Reconnecting" };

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
          <span className="flex items-center gap-1.5" role="status" title="Saving and live sync with other devices">
            <span className={`h-2.5 w-2.5 rounded-full ${sync.color}`} />
            {sync.text}
          </span>
          <span className="rounded bg-white/15 px-2 py-0.5 font-semibold uppercase">{status}</span>
          {status !== "final" ? (
            <button onClick={endGame} className="rounded-md bg-white px-3 py-1.5 font-semibold text-zinc-900 hover:bg-zinc-100">
              End game
            </button>
          ) : null}
        </div>
      </div>

      {snap.needsSignIn && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
          <span className="font-semibold">Your sign-in has expired.</span> {queued ? `${queued} ${queued === 1 ? "entry is" : "entries are"} saved on this device.` : ""}{" "}
          <a href={`/login?next=${encodeURIComponent(editHref)}`} target="_blank" rel="noreferrer" className="font-semibold underline">
            Sign in again in a new tab
          </a>
          , then come back here. Uploading resumes on its own.
        </div>
      )}
      {snap.offline && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <span className="font-semibold">No connection.</span> Keep logging: {queued ? `${queued} ${queued === 1 ? "entry is" : "entries are"} saved on this device and` : "new entries are saved on this device and"} will upload automatically when the connection is back. Don&apos;t clear this browser&apos;s data until then.
        </div>
      )}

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
          <Court rule={rule} shots={visibleShots} marker={pending} onCourtClick={onCourtClick} onShotClick={onShotClick} flipped className="rounded-lg" />
          <div className="flex items-center justify-between px-1">
            <CourtLegend />
            <span className="text-xs text-zinc-500">
              {moving ? "Tap the court where the shot was taken" : "Tap the court to log a shot · tap a dot to edit it"}
            </span>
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
                <button
                  onClick={() => setMoving((m) => !m)}
                  className={`h-11 w-full rounded-lg border font-semibold ${
                    moving
                      ? "border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-text)]"
                      : "border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  }`}
                >
                  {moving ? "Now tap the new spot on the court…" : "Move this dot"}
                </button>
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
                      onClick={() => {
                        if (removeRow("shots", editing.id)) setEditingId(null);
                      }}
                      className="h-11 rounded-lg border border-red-300 font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      Delete shot
                    </button>
                  )}
                </div>
                {editing.period !== period && (
                  <button
                    onClick={() => {
                      if (removeRow("shots", editing.id)) setEditingId(null);
                    }}
                    className="w-full py-1 text-sm text-red-600 hover:underline"
                  >
                    Delete shot
                  </button>
                )}
                <button
                  onClick={() => {
                    setEditingId(null);
                    setMoving(false);
                  }}
                  className="w-full py-1 text-sm text-zinc-500 hover:underline"
                >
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
