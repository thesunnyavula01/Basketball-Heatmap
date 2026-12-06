// Box-score math shared by the live tracker and the public pages.

export type ShotLike = { player_id: string; made: boolean; is_three: boolean };
export type FreeThrowLike = { player_id: string; made: boolean };

export type StatLine = {
  fgm: number;
  fga: number;
  fg3m: number;
  fg3a: number;
  ftm: number;
  fta: number;
  pts: number;
};

export const emptyLine = (): StatLine => ({ fgm: 0, fga: 0, fg3m: 0, fg3a: 0, ftm: 0, fta: 0, pts: 0 });

function add(line: StatLine, shot?: ShotLike, ft?: FreeThrowLike) {
  if (shot) {
    line.fga++;
    if (shot.is_three) line.fg3a++;
    if (shot.made) {
      line.fgm++;
      if (shot.is_three) line.fg3m++;
      line.pts += shot.is_three ? 3 : 2;
    }
  }
  if (ft) {
    line.fta++;
    if (ft.made) {
      line.ftm++;
      line.pts += 1;
    }
  }
}

/** Per-player lines plus the team total. */
export function boxScore(shots: ShotLike[], freeThrows: FreeThrowLike[]) {
  const byPlayer = new Map<string, StatLine>();
  const total = emptyLine();
  const lineFor = (id: string) => {
    let l = byPlayer.get(id);
    if (!l) byPlayer.set(id, (l = emptyLine()));
    return l;
  };
  for (const s of shots) {
    add(lineFor(s.player_id), s);
    add(total, s);
  }
  for (const f of freeThrows) {
    add(lineFor(f.player_id), undefined, f);
    add(total, undefined, f);
  }
  return { byPlayer, total };
}

/** "47.1" or "—" when there are no attempts. */
export function pct(made: number, att: number) {
  return att ? ((made / att) * 100).toFixed(1) : "—";
}

export function periodLabel(p: number) {
  return p <= 4 ? `Q${p}` : p === 5 ? "OT" : `${p - 4}OT`;
}

type Keyed = { player_id: string; game_id: string; period: number };

/** Lines grouped by any key (game id, player id, period), e.g. a player's game log. */
export function linesBy<K>(
  shots: (ShotLike & Keyed)[],
  freeThrows: (FreeThrowLike & Keyed)[],
  key: (row: Keyed) => K,
) {
  const out = new Map<K, StatLine>();
  const lineFor = (k: K) => {
    let l = out.get(k);
    if (!l) out.set(k, (l = emptyLine()));
    return l;
  };
  for (const s of shots) add(lineFor(key(s)), s);
  for (const f of freeThrows) add(lineFor(key(f)), undefined, f);
  return out;
}

export type SeasonLine = StatLine & { gp: number };

/**
 * Season totals per player. Games played counts games with at least one
 * logged attempt (the app doesn't track minutes or appearances).
 */
export function seasonLines(
  shots: (ShotLike & Keyed)[],
  freeThrows: (FreeThrowLike & Keyed)[],
) {
  const totals = linesBy(shots, freeThrows, (r) => r.player_id);
  const games = new Map<string, Set<string>>();
  for (const r of [...shots, ...freeThrows]) {
    let set = games.get(r.player_id);
    if (!set) games.set(r.player_id, (set = new Set()));
    set.add(r.game_id);
  }
  const out = new Map<string, SeasonLine>();
  for (const [id, line] of totals) out.set(id, { ...line, gp: games.get(id)?.size ?? 0 });
  return out;
}

/** Per-game average, one decimal. */
export function perGame(total: number, gp: number) {
  return gp ? (total / gp).toFixed(1) : "—";
}
