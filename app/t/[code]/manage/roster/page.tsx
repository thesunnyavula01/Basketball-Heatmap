import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatHeight, gradeLabel, playerName, requireMember, type Player } from "@/lib/team";
import { setPlayerActive } from "./actions";
import { PlayerForm } from "./player-form";

export const metadata = { title: "Roster · Shot Chart" };

export default async function RosterPage({ params }: PageProps<"/t/[code]/manage/roster">) {
  const { code } = await params;
  const { team } = await requireMember(code, `/t/${code}/manage/roster`);

  const supabase = await createClient();
  const { data: players } = await supabase
    .from("players")
    .select("*")
    .eq("team_id", team.id)
    .order("jersey_number", { ascending: true, nullsFirst: false })
    .order("last_name");

  const active = (players ?? []).filter((p) => p.active);
  const inactive = (players ?? []).filter((p) => !p.active);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Roster</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Active players appear on the shot-entry screen. Deactivate players who leave the team to keep their stats.
        </p>
      </section>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-3 font-semibold">Add a player</h2>
        <PlayerForm code={code} />
      </section>

      <RosterTable code={code} title={`Active (${active.length})`} players={active} />
      {inactive.length > 0 && <RosterTable code={code} title={`Inactive (${inactive.length})`} players={inactive} muted />}
    </div>
  );
}

function RosterTable({
  code,
  title,
  players,
  muted,
}: {
  code: string;
  title: string;
  players: Player[];
  muted?: boolean;
}) {
  return (
    <section>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className={`w-full text-sm ${muted ? "text-zinc-500" : ""}`}>
          <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
            <tr>
              <th className="w-14 px-4 py-2">#</th>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Pos</th>
              <th className="px-4 py-2">Gr</th>
              <th className="px-4 py-2">Ht</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {players.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2 font-mono font-bold">{p.jersey_number ?? "—"}</td>
                <td className="px-4 py-2 font-medium">{playerName(p)}</td>
                <td className="px-4 py-2">{p.position ?? "—"}</td>
                <td className="px-4 py-2">{gradeLabel(p.grade)}</td>
                <td className="px-4 py-2">{formatHeight(p.height_inches)}</td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-3">
                    <Link href={`/t/${code}/manage/roster/${p.id}`} className="text-xs font-medium text-[var(--brand)] hover:underline">
                      Edit
                    </Link>
                    <form action={setPlayerActive}>
                      <input type="hidden" name="code" value={code} />
                      <input type="hidden" name="player_id" value={p.id} />
                      <input type="hidden" name="active" value={String(!p.active)} />
                      <button type="submit" className="text-xs font-medium hover:underline">
                        {p.active ? "Deactivate" : "Reactivate"}
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {players.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                  No players yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
