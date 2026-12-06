// Offline-first state for the live shot tracker.
//
// Every change the scorer makes is written to an "outbox" in localStorage
// first, then sent to Supabase in order. If the gym Wi-Fi drops, entries stay
// queued on the device (they survive a reload or a closed tab) and upload as
// soon as a request gets through. What the screen shows is always:
//
//     base (rows the server has confirmed)  +  outbox (changes not sent yet)
//
// Rows get their ids on the device (crypto.randomUUID), so re-sending an
// insert after a lost response can't create a duplicate. A Web Lock stops two
// tabs from uploading the same outbox at once, and storage events keep tabs in step.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type Status = "scheduled" | "live" | "final";
export type Shot = {
  id: string;
  player_id: string;
  x_ft: number;
  y_ft: number;
  made: boolean;
  is_three: boolean;
  period: number;
  created_at: string;
};
export type FreeThrow = { id: string; player_id: string; made: boolean; period: number; created_at: string };
export type GameState = { opp_score: number; team_score: number | null; status: Status };
export type Base = { shots: Shot[]; fts: FreeThrow[]; game: GameState };
export type ShotPatch = Partial<Pick<Shot, "made" | "player_id" | "period" | "x_ft" | "y_ft" | "is_three">>;

export type Op =
  | { qid: string; kind: "insert-shot"; row: Shot }
  | { qid: string; kind: "insert-ft"; row: FreeThrow }
  | { qid: string; kind: "update-shot"; id: string; patch: ShotPatch }
  | { qid: string; kind: "delete"; table: "shots" | "free_throws"; id: string }
  | { qid: string; kind: "game"; patch: Partial<GameState> };

type NewOp = Op extends infer O ? (O extends Op ? Omit<O, "qid"> : never) : never;

type Persisted = {
  v: 1;
  /** Device time the base was last written */
  savedAt: number;
  base: Base | null;
  outbox: Op[];
  /** qid of the op being sent right now (never merged into while in flight) */
  inflight: string | null;
  /** The game's team (sent with inserts; the database also derives it) */
  teamId?: string;
  /** Where this game's tracker lives, for the "Open tracker" link */
  href?: string;
};

export type Snapshot = {
  base: Base;
  outbox: Op[];
  /** Requests are failing: entries are being kept on the device */
  offline: boolean;
  syncing: boolean;
  /** The session expired: entries wait on the device until the scorer signs in again */
  needsSignIn: boolean;
  lastSyncedAt: number | null;
};

export const SHOT_COLS = "id, player_id, x_ft, y_ft, made, is_three, period, created_at";
export const FT_COLS = "id, player_id, made, period, created_at";

const KEY_PREFIX = "tracker:";
export const storageKey = (gameId: string) => `${KEY_PREFIX}${gameId}`;

export const toShot = (r: Record<string, unknown>): Shot => ({
  id: String(r.id),
  player_id: String(r.player_id),
  x_ft: Number(r.x_ft),
  y_ft: Number(r.y_ft),
  made: Boolean(r.made),
  is_three: Boolean(r.is_three),
  period: Number(r.period),
  created_at: String(r.created_at),
});
export const toFt = (r: Record<string, unknown>): FreeThrow => ({
  id: String(r.id),
  player_id: String(r.player_id),
  made: Boolean(r.made),
  period: Number(r.period),
  created_at: String(r.created_at),
});

function upsertById<T extends { id: string }>(list: T[], row: T): T[] {
  return list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row];
}

/** Apply one change to a state. Used both for confirmed ops and to overlay the outbox. */
export function applyOp(base: Base, op: Op): Base {
  switch (op.kind) {
    case "insert-shot":
      return { ...base, shots: upsertById(base.shots, op.row) };
    case "insert-ft":
      return { ...base, fts: upsertById(base.fts, op.row) };
    case "update-shot":
      return { ...base, shots: base.shots.map((s) => (s.id === op.id ? { ...s, ...op.patch } : s)) };
    case "delete":
      return op.table === "shots"
        ? { ...base, shots: base.shots.filter((s) => s.id !== op.id) }
        : { ...base, fts: base.fts.filter((f) => f.id !== op.id) };
    case "game":
      return { ...base, game: { ...base.game, ...op.patch } };
  }
}

/** What the scorer sees: confirmed rows plus every queued change. */
export function currentView(s: Snapshot) {
  const view = s.outbox.reduce(applyOp, s.base);
  const pendingIds = new Set<string>();
  for (const op of s.outbox) {
    if (op.kind === "insert-shot" || op.kind === "insert-ft") pendingIds.add(op.row.id);
    else if (op.kind === "update-shot" || op.kind === "delete") pendingIds.add(op.id);
  }
  const byTime = (a: { created_at: string }, b: { created_at: string }) => a.created_at.localeCompare(b.created_at);
  return { ...view, shots: [...view.shots].sort(byTime), fts: [...view.fts].sort(byTime), pendingIds };
}

/** Entries that are on this device but not on the server yet (game-row edits excluded). */
export function pendingCount(outbox: Op[]) {
  return outbox.filter((o) => o.kind !== "game").length;
}

type SendResult = { ok: true } | { ok: false; transient: boolean; auth?: boolean; message: string };

/**
 * Network trouble, timeouts, server errors and expired sessions are worth
 * retrying. A database rejection (RLS, a constraint, the player check
 * trigger) will never succeed, so that change is dropped and reported.
 */
function classify(error: { message?: string; code?: string } | null, status: number): SendResult {
  if (!error) return { ok: true };
  const message = error.message ?? "Unknown error";
  const auth = status === 401 || error.code === "PGRST301" || error.code === "PGRST303";
  const transient =
    auth ||
    status === 0 ||
    status === 408 ||
    status === 429 ||
    status >= 500 ||
    /fetch|network|load failed|timeout|offline/i.test(message);
  return { ok: false, transient, auth, message };
}

const memory = new Map<string, string>(); // fallback when localStorage is unavailable

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}
function writeRaw(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
}

function read(key: string): Persisted {
  const raw = typeof window === "undefined" ? null : readRaw(key);
  if (raw) {
    try {
      const p = JSON.parse(raw) as Persisted;
      if (p.v === 1 && Array.isArray(p.outbox)) return p;
    } catch {
      // fall through to a fresh record
    }
  }
  return { v: 1, savedAt: 0, base: null, outbox: [], inflight: null };
}

/** Games on this device that still have queued entries (for the site-wide upload banner). */
export function gamesWithPendingEntries(): { gameId: string; count: number; href?: string }[] {
  const out: { gameId: string; count: number; href?: string }[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(KEY_PREFIX)) continue;
      const p = read(key);
      const count = pendingCount(p.outbox);
      if (count) out.push({ gameId: key.slice(KEY_PREFIX.length), count, href: p.href });
    }
  } catch {
    // storage blocked: nothing to report
  }
  return out;
}

export class TrackerStore {
  private key: string;
  private snapshot: Snapshot;
  private listeners = new Set<() => void>();
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private retries = 0;
  private running = false;
  private rerun = false;
  private wantRefresh = false;
  private started = false;
  private teamId: string | undefined;

  constructor(
    private supabase: SupabaseClient<Database>,
    private gameId: string,
    /** Server-rendered state; null when only uploading (site-wide banner) */
    initial: Base | null,
    /** Server time the page was rendered (ms); a newer device copy wins, e.g. after an offline reload */
    renderedAt: number,
    private onReject: (message: string, op: Op) => void = () => {},
    /** Team and tracker URL, remembered on the device with the outbox */
    meta?: { teamId: string; href: string },
  ) {
    this.key = storageKey(gameId);
    const p = read(this.key);
    this.teamId = meta?.teamId ?? p.teamId;
    const base = p.base && p.savedAt > renderedAt ? p.base : (initial ?? p.base ?? emptyBase());
    if (initial && typeof window !== "undefined") {
      // Remember the freshest base so an offline reload starts from it
      this.write({ ...p, base, savedAt: Math.max(p.savedAt, renderedAt), teamId: this.teamId, href: meta?.href ?? p.href });
    }
    this.snapshot = {
      base,
      outbox: p.outbox,
      offline: typeof navigator !== "undefined" ? !navigator.onLine : false,
      syncing: false,
      needsSignIn: false,
      lastSyncedAt: null,
    };
  }

  // ---------- useSyncExternalStore ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snapshot;

  private set(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  private write(p: Persisted) {
    writeRaw(this.key, JSON.stringify(p));
  }

  /** Re-read storage (another tab, or this tab's flusher, changed it). */
  private reload() {
    const p = read(this.key);
    this.set({ outbox: p.outbox, base: p.base ?? this.snapshot.base });
  }

  // ---------- Lifecycle ----------
  start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    window.addEventListener("online", this.onOnline);
    window.addEventListener("offline", this.onOffline);
    window.addEventListener("storage", this.onStorage);
    this.sync({ refresh: navigator.onLine });
  }

  stop() {
    this.started = false;
    clearTimeout(this.retryTimer);
    window.removeEventListener("online", this.onOnline);
    window.removeEventListener("offline", this.onOffline);
    window.removeEventListener("storage", this.onStorage);
  }

  private onOnline = () => {
    this.retries = 0;
    this.sync({ refresh: true });
  };
  private onOffline = () => this.set({ offline: true });
  private onStorage = (e: StorageEvent) => {
    if (e.key !== this.key) return;
    this.reload();
    if (this.snapshot.outbox.length) this.sync();
  };

  // ---------- Changes from the scorer ----------
  enqueue(change: NewOp) {
    const p = read(this.key);
    const op = { ...change, qid: crypto.randomUUID() } as Op;
    const open = (o: Op) => o.qid !== p.inflight; // never merge into a request already on the wire
    let outbox = p.outbox;

    if (op.kind === "update-shot") {
      const ins = outbox.find((o) => open(o) && o.kind === "insert-shot" && o.row.id === op.id);
      const upd = outbox.find((o) => open(o) && o.kind === "update-shot" && o.id === op.id);
      if (ins && ins.kind === "insert-shot") {
        outbox = outbox.map((o) => (o === ins ? { ...ins, row: { ...ins.row, ...op.patch } } : o));
      } else if (upd && upd.kind === "update-shot") {
        outbox = outbox.map((o) => (o === upd ? { ...upd, patch: { ...upd.patch, ...op.patch } } : o));
      } else outbox = [...outbox, op];
    } else if (op.kind === "delete") {
      // Drop queued work for the row; always send the delete (harmless if it never reached the server)
      outbox = [
        ...outbox.filter(
          (o) =>
            !open(o) ||
            !(
              ((o.kind === "insert-shot" || o.kind === "insert-ft") && o.row.id === op.id) ||
              ((o.kind === "update-shot" || o.kind === "delete") && o.id === op.id)
            ),
        ),
        op,
      ];
    } else if (op.kind === "game") {
      const g = outbox.find((o) => open(o) && o.kind === "game");
      outbox =
        g && g.kind === "game"
          ? [...outbox.filter((o) => o !== g), { ...g, patch: { ...g.patch, ...op.patch } }]
          : [...outbox, op];
    } else outbox = [...outbox, op];

    this.write({ ...p, outbox });
    this.set({ outbox });
    this.sync();
  }

  // ---------- Changes from the server ----------
  /** A Realtime event: another device (or this one) changed a row. */
  applyRemote(change: Op) {
    const p = read(this.key);
    const base = applyOp(p.base ?? this.snapshot.base, change);
    this.write({ ...p, base, savedAt: Date.now() });
    this.set({ base });
  }

  /** Upload everything queued, then (optionally) reload the game from the server. */
  sync(opts: { refresh?: boolean } = {}) {
    if (opts.refresh) this.wantRefresh = true;
    if (this.running) {
      this.rerun = true;
      return;
    }
    clearTimeout(this.retryTimer);
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    const job = () => this.run();
    this.running = true;
    const done = () => {
      this.running = false;
      if (this.rerun) {
        this.rerun = false;
        this.sync();
      }
    };
    if (locks?.request) {
      // ifAvailable: if another tab holds the lock, it's already uploading this game
      void locks.request(this.key, { ifAvailable: true }, (lock) => (lock ? job() : this.reload())).finally(done);
    } else void job().finally(done);
  }

  private async run() {
    const first = read(this.key);
    // We hold the lock, so a leftover "in flight" marker is from a tab that closed mid-request
    if (first.inflight) this.write({ ...first, inflight: null });
    if (first.outbox.length) this.set({ syncing: true });

    while (true) {
      const p = read(this.key);
      const op = p.outbox[0];
      if (!op) break;
      this.write({ ...p, inflight: op.qid });
      const res = await this.send(op);
      const q = read(this.key);
      q.inflight = null;
      if (res.ok) {
        q.outbox = q.outbox.filter((o) => o.qid !== op.qid);
        q.base = applyOp(q.base ?? this.snapshot.base, op);
        q.savedAt = Date.now();
        this.write(q);
        this.retries = 0;
        this.set({ outbox: q.outbox, base: q.base, offline: false, needsSignIn: false, lastSyncedAt: Date.now() });
        continue;
      }
      if (res.transient) {
        this.write(q);
        this.set({ outbox: q.outbox, offline: !res.auth, needsSignIn: Boolean(res.auth), syncing: false });
        this.scheduleRetry();
        return;
      }
      // The server refused this change: drop it so the queue keeps moving, and tell the scorer
      q.outbox = q.outbox.filter((o) => o.qid !== op.qid);
      this.write(q);
      this.set({ outbox: q.outbox, offline: false, needsSignIn: false });
      this.onReject(res.message, op);
    }
    this.set({ syncing: false });

    if (this.wantRefresh) {
      this.wantRefresh = false;
      await this.refresh();
    }
  }

  private scheduleRetry() {
    clearTimeout(this.retryTimer);
    const delay = Math.min(30_000, 2_000 * 2 ** this.retries++);
    this.retryTimer = setTimeout(() => this.sync({ refresh: true }), delay);
  }

  private async send(op: Op): Promise<SendResult> {
    const db = this.supabase;
    try {
      if (op.kind === "insert-shot") {
        // is_three is left out: the database computes it from the team's three-point rule
        const { id, player_id, x_ft, y_ft, made, period, created_at } = op.row;
        const { error, status } = await db
          .from("shots")
          .upsert(
            // team_id is also set by the database from the game; older queued entries may lack it
            { id, player_id, x_ft, y_ft, made, period, created_at, game_id: this.gameId, team_id: this.teamId as string },
            { onConflict: "id", ignoreDuplicates: true },
          );
        return classify(error, status);
      }
      if (op.kind === "insert-ft") {
        const { error, status } = await db
          .from("free_throws")
          .upsert({ ...op.row, game_id: this.gameId, team_id: this.teamId as string }, { onConflict: "id", ignoreDuplicates: true });
        return classify(error, status);
      }
      if (op.kind === "update-shot") {
        // is_three in a patch is only for the screen; the database recomputes it from x/y
        const { is_three: _ignored, ...patch } = op.patch;
        void _ignored;
        const { error, status } = await db.from("shots").update(patch).eq("id", op.id);
        return classify(error, status);
      }
      if (op.kind === "delete") {
        const { error, status } = await db.from(op.table).delete().eq("id", op.id);
        return classify(error, status);
      }
      const { error, status } = await db.from("games").update(op.patch).eq("id", this.gameId);
      return classify(error, status);
    } catch (e) {
      return { ok: false, transient: true, message: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Replace the confirmed state with a fresh copy from the server. */
  private async refresh() {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const db = this.supabase;
    try {
      const [shots, fts, game] = await Promise.all([
        db.from("shots").select(SHOT_COLS).eq("game_id", this.gameId).order("created_at"),
        db.from("free_throws").select(FT_COLS).eq("game_id", this.gameId).order("created_at"),
        db.from("games").select("opp_score, team_score, status").eq("id", this.gameId).single(),
      ]);
      if (shots.error || fts.error || game.error || !game.data) return;
      const base: Base = {
        shots: (shots.data ?? []).map((r) => toShot(r)),
        fts: (fts.data ?? []).map((r) => toFt(r)),
        game: { opp_score: game.data.opp_score ?? 0, team_score: game.data.team_score, status: game.data.status },
      };
      const p = read(this.key);
      this.write({ ...p, base, savedAt: Date.now() });
      this.set({ base, offline: false, lastSyncedAt: Date.now() });
    } catch {
      // Still offline; the next sync will try again
    }
  }
}

function emptyBase(): Base {
  return { shots: [], fts: [], game: { opp_score: 0, team_score: null, status: "scheduled" } };
}
