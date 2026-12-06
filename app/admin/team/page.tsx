import { requireStaff } from "@/lib/auth";
import { getSeasons, getTeam } from "@/lib/team";
import { createPublicClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteSeason, setCurrentSeason } from "./actions";
import { SeasonForm } from "./season-form";
import { TeamForm } from "./team-form";

export const metadata = { title: "Team settings · Shot Chart" };

export default async function TeamPage() {
  await requireStaff("/admin/team");
  const team = await getTeam();
  const seasons = team ? await getSeasons(team.id) : [];

  // Game counts per season (only empty seasons can be deleted)
  const supabase = await createPublicClient();
  const { data: games } = seasons.length
    ? await supabase.from("games").select("season_id").in("season_id", seasons.map((s) => s.id))
    : { data: [] };
  const gameCount = new Map<string, number>();
  (games ?? []).forEach((g) => gameCount.set(g.season_id, (gameCount.get(g.season_id) ?? 0) + 1));

  const latest = seasons[0]?.label.match(/^(\d{4})/)?.[1];
  const nextStart = latest ? Number(latest) + 1 : new Date().getFullYear();
  const suggested = `${nextStart}-${String(nextStart + 1).slice(2)}`;

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Team settings</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Name, colors and logo appear across the public pages. The three-point line decides which
          shots count as 3s.
        </p>
      </section>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <TeamForm team={team} />
      </section>

      {team && (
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
                      <span className="rounded bg-[var(--brand)] px-2 py-0.5 text-xs text-[var(--brand-text)]">
                        Current
                      </span>
                    )}
                    <span className="text-zinc-500">
                      {count} game{count === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="flex gap-3">
                    {!s.is_current && (
                      <form action={setCurrentSeason}>
                        <input type="hidden" name="team_id" value={team.id} />
                        <input type="hidden" name="season_id" value={s.id} />
                        <button type="submit" className="text-xs font-medium text-[var(--brand)] hover:underline">
                          Make current
                        </button>
                      </form>
                    )}
                    {count === 0 && (
                      <form action={deleteSeason}>
                        <input type="hidden" name="season_id" value={s.id} />
                        <ConfirmButton message={`Delete season ${s.label}?`}>Delete</ConfirmButton>
                      </form>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <SeasonForm teamId={team.id} suggested={suggested} />
        </section>
      )}
    </div>
  );
}
