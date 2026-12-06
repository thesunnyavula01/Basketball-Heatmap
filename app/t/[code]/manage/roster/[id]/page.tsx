import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatHeight, playerName, requireMember } from "@/lib/team";
import { ConfirmButton } from "@/components/confirm-button";
import { deletePlayer } from "../actions";
import { PlayerForm } from "../player-form";

export const metadata = { title: "Edit player · Shot Chart" };

export default async function EditPlayerPage({ params }: PageProps<"/t/[code]/manage/roster/[id]">) {
  const { code, id } = await params;
  const { team } = await requireMember(code, `/t/${code}/manage/roster/${id}`);

  const supabase = await createClient();
  const { data: player } = await supabase.from("players").select("*").eq("id", id).eq("team_id", team.id).maybeSingle();
  if (!player) notFound();

  const [{ count: shots }, { count: fts }] = await Promise.all([
    supabase.from("shots").select("id", { count: "exact", head: true }).eq("player_id", id),
    supabase.from("free_throws").select("id", { count: "exact", head: true }).eq("player_id", id),
  ]);
  const statCount = (shots ?? 0) + (fts ?? 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Edit {playerName(player)}</h1>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <PlayerForm
          code={code}
          player={{
            id: player.id,
            first_name: player.first_name,
            last_name: player.last_name,
            jersey_number: player.jersey_number,
            position: player.position,
            grade: player.grade,
            height: player.height_inches ? formatHeight(player.height_inches) : "",
          }}
        />
      </section>

      <section className="rounded-xl border border-red-200 p-4 text-sm dark:border-red-900">
        <h2 className="font-semibold text-red-700 dark:text-red-400">Delete player</h2>
        {statCount > 0 ? (
          <p className="mt-1 text-zinc-500">
            {playerName(player)} has {statCount} logged shot{statCount === 1 ? "" : "s"}, so they can&apos;t be deleted.
            Deactivate them from the roster instead to keep their stats.
          </p>
        ) : (
          <form action={deletePlayer} className="mt-2">
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="player_id" value={player.id} />
            <ConfirmButton
              message={`Delete ${playerName(player)}? This can't be undone.`}
              className="rounded-md border border-red-300 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
            >
              Delete player
            </ConfirmButton>
          </form>
        )}
      </section>
    </div>
  );
}
