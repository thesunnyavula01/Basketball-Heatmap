import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/team";
import { ConfirmButton } from "@/components/confirm-button";
import { TeamForm } from "@/components/team-form";
import { THREE_POINT_LINES } from "@/lib/court";
import { deleteSeason, saveTeam, setCurrentSeason } from "./actions";
import { DeleteTeamForm } from "./delete-team-form";
import { SeasonForm } from "./season-form";

export const metadata = { title: "Team settings · Shot Chart" };

export default async function TeamSettingsPage({ params }: PageProps<"/t/[code]/manage/team">) {
  const { code } = await params;
  const { team, isOwner } = await requireMember(code, `/t/${code}/manage/team`);

  const supabase = await createClient();
  const [{ data: seasonRows }, { data: games }] = await Promise.all([
    supabase.from("seasons").select("*").eq("team_id", team.id).order("label", { ascending: false }),
    supabase.from("games").select("season_id").eq("team_id", team.id),
  ]);
  const seasons = seasonRows ?? [];
  // Game counts per season (only empty seasons can be deleted)
  const gameCount = new Map<string, number>();
  (games ?? []).forEach((g) => gameCount.set(g.season_id, (gameCount.get(g.season_id) ?? 0) + 1));

  const latest = seasons[0]?.label.match(/^(\d{4})/)?.[1];
  const nextStart = latest ? Number(latest) + 1 : new Date().getFullYear();
  const suggested = `${nextStart}-${String(nextStart + 1).slice(2)}`;

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">{isOwner ? "Team & seasons" : "Seasons"}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Name, colors and logo appear across the shared pages. The three-point line decides which shots count as 3s.
        </p>
      </section>

      {isOwner ? (
        <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <TeamForm team={team} action={saveTeam} hidden={{ code }} />
        </section>
      ) : (
        <section className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <p>
            <span className="font-semibold">{team.name} {team.mascot}</span>
            {team.school ? ` · ${team.school}` : ""} · {THREE_POINT_LINES[team.three_point_rule].label}
          </p>
          <p className="mt-1 text-zinc-500">Only the team owner can change the name, colors, logo or three-point line.</p>
        </section>
      )}

      <section className="space-y-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-semibold">Seasons</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {seasons.map((s) => {
            const count = gameCount.get(s.id) ?? 0;
            return (
              <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                <span className="flex items-center gap-2">
                  <span className="font-medium">{s.label}</span>
                  {s.is_current && (
                    <span className="rounded bg-[var(--brand)] px-2 py-0.5 text-xs text-[var(--brand-text)]">Current</span>
                  )}
                  <span className="text-zinc-500">
                    {count} game{count === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="flex gap-3">
                  {!s.is_current && (
                    <form action={setCurrentSeason}>
                      <input type="hidden" name="code" value={code} />
                      <input type="hidden" name="season_id" value={s.id} />
                      <button type="submit" className="text-xs font-medium text-[var(--brand)] hover:underline">
                        Make current
                      </button>
                    </form>
                  )}
                  {count === 0 && (
                    <form action={deleteSeason}>
                      <input type="hidden" name="code" value={code} />
                      <input type="hidden" name="season_id" value={s.id} />
                      <ConfirmButton message={`Delete season ${s.label}?`}>Delete</ConfirmButton>
                    </form>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <SeasonForm code={code} suggested={suggested} />
      </section>

      {isOwner && (
        <section className="rounded-xl border border-red-200 p-4 text-sm dark:border-red-900">
          <h2 className="font-semibold text-red-700 dark:text-red-400">Delete team</h2>
          <p className="mt-1 text-zinc-500">
            Permanently deletes {team.name}, its roster, games and every logged shot. The shared link stops working. This
            can&apos;t be undone.
          </p>
          <DeleteTeamForm code={code} teamName={team.name} />
        </section>
      )}
    </div>
  );
}
