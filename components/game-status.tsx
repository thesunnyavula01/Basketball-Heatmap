import type { Game } from "@/lib/team";

export function gameResult(g: Pick<Game, "team_score" | "opp_score">) {
  if (g.team_score == null || g.opp_score == null) return null;
  const wl = g.team_score > g.opp_score ? "W" : g.team_score < g.opp_score ? "L" : "T";
  return { wl, text: `${wl} ${g.team_score}-${g.opp_score}` };
}

export function StatusBadge({ status }: { status: Game["status"] }) {
  const styles: Record<Game["status"], string> = {
    scheduled: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
    live: "bg-red-600 text-white animate-pulse",
    final: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
  };
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${styles[status]}`}>
      {status}
    </span>
  );
}

/** "Fri, Nov 21" (dates are stored without a time zone) */
export function formatGameDate(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
