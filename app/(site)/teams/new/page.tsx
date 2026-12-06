import { requireUser } from "@/lib/auth";
import { TeamForm } from "@/components/team-form";
import { createTeam } from "./actions";

export const metadata = { title: "Create a team · Shot Chart" };

export default async function NewTeamPage() {
  await requireUser("/teams/new");

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Create a team</h1>
        <p className="mt-1 text-sm text-zinc-500">
          You&apos;ll be the team&apos;s owner. Next you can add players and games, invite other coaches as admins, and get the
          link to share with parents and players. Everything here can be changed later.
        </p>
      </div>
      <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
        <TeamForm action={createTeam} submitLabel="Create team" />
      </section>
    </main>
  );
}
