import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/form";
import { getCurrentUser } from "@/lib/auth";
import { createAnonClient, createClient } from "@/lib/supabase/server";
import { textOn } from "@/lib/team";
import { JoinForm } from "./join-form";

export const metadata = { title: "Join a team · Shot Chart" };

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const code = (await params).code.toLowerCase();
  const supabase = await createAnonClient();
  const { data } = /^[a-z0-9]{6,32}$/.test(code)
    ? await supabase.rpc("team_for_invite", { p_code: code })
    : { data: null };
  const team = data?.[0];

  if (!team) {
    return (
      <AuthCard title="This join link doesn't work" subtitle="It may have been reset or turned off by the team owner.">
        <p className="text-sm text-zinc-500">Ask the coach who sent it for a new link.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-medium text-[var(--brand)] hover:underline">
          Go to Shot Chart →
        </Link>
      </AuthCard>
    );
  }

  const user = await getCurrentUser();
  if (user) {
    // Already on the team: go straight there
    const authed = await createClient();
    const { data: membership } = await authed
      .from("team_members")
      .select("teams!inner(share_code)")
      .eq("team_id", team.team_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (membership) redirect(`/t/${membership.teams.share_code}/manage`);
  }

  const teamName = `${team.name}${team.mascot ? ` ${team.mascot}` : ""}`;
  const next = encodeURIComponent(`/join/${code}`);

  return (
    <main className="flex flex-1 items-start justify-center px-4 py-16">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div
          className="flex items-center gap-3 border-b-4 px-5 py-4"
          style={{ backgroundColor: team.primary_color, borderColor: team.secondary_color, color: textOn(team.primary_color) }}
        >
          {team.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary external logo URL
            <img src={team.logo_url} alt="" className="h-12 w-12 rounded bg-white/90 object-contain p-0.5" />
          ) : (
            <span
              className="flex h-12 w-12 items-center justify-center rounded text-xl font-black"
              style={{ backgroundColor: team.secondary_color, color: team.primary_color }}
            >
              {team.name.slice(0, 1)}
            </span>
          )}
          <div className="min-w-0">
            {team.school && <div className="truncate text-xs opacity-80">{team.school}</div>}
            <div className="truncate text-lg font-black">{teamName}</div>
          </div>
        </div>
        <div className="space-y-4 p-5">
          <p className="text-sm">
            You&apos;ve been invited to join <strong>{teamName}</strong> as an <strong>admin</strong>. Admins add players and games and
            log shots.
          </p>
          {user ? (
            <>
              <JoinForm code={code} />
              <p className="text-xs text-zinc-500">Joining as {user.email}.</p>
            </>
          ) : (
            <div className="space-y-2">
              <Link
                href={`/signup?next=${next}`}
                className="block w-full rounded-md bg-[var(--brand)] px-4 py-2 text-center font-semibold text-[var(--brand-text)] hover:opacity-90"
              >
                Create an account to join
              </Link>
              <Link
                href={`/login?next=${next}`}
                className="block w-full rounded-md border border-zinc-300 px-4 py-2 text-center font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                I already have an account
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
