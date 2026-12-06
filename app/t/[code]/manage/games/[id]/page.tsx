import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/team";
import { ConfirmButton } from "@/components/confirm-button";
import { formatGameDate } from "@/components/game-status";
import { deleteGame } from "../actions";
import { GameForm } from "../game-form";

export const metadata = { title: "Edit game · Shot Chart" };

export default async function EditGamePage({ params }: PageProps<"/t/[code]/manage/games/[id]">) {
  const { code, id } = await params;
  const { team } = await requireMember(code, `/t/${code}/manage/games/${id}`);

  const supabase = await createClient();
  const { data: game } = await supabase.from("games").select("*").eq("id", id).eq("team_id", team.id).maybeSingle();
  if (!game) notFound();

  const [{ count: shots }, { count: fts }] = await Promise.all([
    supabase.from("shots").select("id", { count: "exact", head: true }).eq("game_id", id),
    supabase.from("free_throws").select("id", { count: "exact", head: true }).eq("game_id", id),
  ]);
  const statCount = (shots ?? 0) + (fts ?? 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">
        {game.home_away === "away" ? "@" : "vs"} {game.opponent}
        <span className="ml-2 text-base font-normal text-zinc-500">{formatGameDate(game.game_date)}</span>
      </h1>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/t/${code}/games/${game.id}?edit=1`}
          className="rounded-md bg-[var(--brand)] px-3 py-1.5 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90"
        >
          {game.status === "final" ? "Edit shots on the court" : "Track shots"}
        </Link>
        <Link
          href={`/t/${code}/games/${game.id}`}
          className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          View game page
        </Link>
      </div>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <GameForm code={code} seasonId={game.season_id} game={game} />
      </section>

      <section className="rounded-xl border border-red-200 p-4 text-sm dark:border-red-900">
        <h2 className="font-semibold text-red-700 dark:text-red-400">Delete game</h2>
        <p className="mt-1 text-zinc-500">
          {statCount > 0
            ? `This also deletes the ${statCount} shots and free throws logged in this game.`
            : "No shots have been logged in this game."}
        </p>
        <form action={deleteGame} className="mt-2">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="game_id" value={game.id} />
          <input type="hidden" name="season_id" value={game.season_id} />
          <ConfirmButton
            message={
              statCount > 0
                ? `Delete this game and its ${statCount} logged shots/free throws? This can't be undone.`
                : "Delete this game?"
            }
            className="rounded-md border border-red-300 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
          >
            Delete game
          </ConfirmButton>
        </form>
      </section>
    </div>
  );
}
