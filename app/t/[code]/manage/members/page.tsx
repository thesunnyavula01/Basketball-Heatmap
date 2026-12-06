import { ConfirmButton } from "@/components/confirm-button";
import { CopyField } from "@/components/copy-field";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { requireMember, teamDisplayName } from "@/lib/team";
import { leaveTeam, removeMember, rotateShareLink, setJoinLink, transferOwnership } from "./actions";

export const metadata = { title: "Sharing & admins · Shot Chart" };

const NOTICES: Record<string, string> = {
  share_rotated: "New share link made. The old link no longer works, so send this one out.",
  join_reset: "New join link made. The old join link no longer works.",
  join_off: "Joining is turned off. Nobody can join with a link until you make a new one.",
  transferred: "Ownership transferred. You're now an admin.",
};
const ERRORS: Record<string, string> = {
  rotate: "Couldn't make a new share link. Try again.",
  owner_leave: "The owner can't leave the team. Transfer ownership to another admin first, or delete the team.",
};

const smallButton = "text-xs font-medium hover:underline";

export default async function MembersPage({ params, searchParams }: PageProps<"/t/[code]/manage/members">) {
  const { code } = await params;
  const { team, user, isOwner } = await requireMember(code, `/t/${code}/manage/members`);
  const query = await searchParams;
  const notice = typeof query.notice === "string" ? NOTICES[query.notice] : undefined;
  const error = typeof query.error === "string" ? ERRORS[query.error] : undefined;

  const supabase = await createClient();
  const [{ data: members }, { data: invite }] = await Promise.all([
    supabase.rpc("team_member_list", { p_team: team.id }),
    isOwner ? supabase.from("team_invites").select("code").eq("team_id", team.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const siteUrl = await getSiteUrl();
  const shareUrl = `${siteUrl}/t/${code}`;
  const joinUrl = invite?.code ? `${siteUrl}/join/${invite.code}` : null;
  const name = teamDisplayName(team);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Sharing &amp; admins</h1>
        <p className="mt-1 text-sm text-zinc-500">Who can see {name}&apos;s charts, and who can change them.</p>
      </section>

      {notice && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {/* Share link: view only */}
      <section className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div>
          <h2 className="font-semibold">Share link (view only)</h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Anyone with this link can see the team&apos;s shot charts, heatmaps, roster and box scores, without an account. They
            can&apos;t change anything. The team isn&apos;t listed or searchable anywhere else.
          </p>
        </div>
        <CopyField label="Share link" value={shareUrl} shareTitle={`${name} shot charts`} />
        {isOwner && (
          <form action={rotateShareLink} className="text-sm">
            <input type="hidden" name="code" value={code} />
            <ConfirmButton
              message="Make a new share link? The current link will stop working for everyone who has it."
              className="font-medium text-zinc-600 hover:underline dark:text-zinc-400"
            >
              Make a new share link (stops the old one)
            </ConfirmButton>
          </form>
        )}
      </section>

      {/* Join link: becomes an admin */}
      <section className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div>
          <h2 className="font-semibold">Add admins</h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Admins can add players, games and seasons, and log or fix shots. Send this join link to coaches and stat-keepers
            by text or email. They make an account (or sign in), then join. Only share it with people you trust.
          </p>
        </div>
        {isOwner ? (
          <>
            {joinUrl ? (
              <CopyField label="Join link" value={joinUrl} shareTitle={`Join ${name} on Shot Chart`} />
            ) : (
              <p className="rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                Joining is turned off.
              </p>
            )}
            <div className="flex flex-wrap gap-4 text-sm">
              <form action={setJoinLink}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="enabled" value="true" />
                {joinUrl ? (
                  <ConfirmButton
                    message="Make a new join link? The current join link will stop working."
                    className="font-medium text-zinc-600 hover:underline dark:text-zinc-400"
                  >
                    Make a new join link
                  </ConfirmButton>
                ) : (
                  <button type="submit" className="font-semibold text-[var(--brand)] hover:underline dark:text-inherit">
                    Turn on joining
                  </button>
                )}
              </form>
              {joinUrl && (
                <form action={setJoinLink}>
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="enabled" value="false" />
                  <button type="submit" className="font-medium text-zinc-600 hover:underline dark:text-zinc-400">
                    Turn off joining
                  </button>
                </form>
              )}
            </div>
          </>
        ) : (
          <p className="rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
            Ask the team owner for the join link.
          </p>
        )}
      </section>

      {/* Members */}
      <section>
        <h2 className="mb-2 font-semibold">Admins ({members?.length ?? 0})</h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {(members ?? []).map((m) => {
                const isMe = m.user_id === user.id;
                return (
                  <tr key={m.user_id}>
                    <td className="px-4 py-2 font-medium">
                      {m.display_name || "—"}
                      {isMe && <span className="font-normal text-zinc-500"> (you)</span>}
                    </td>
                    <td className="px-4 py-2">{m.email}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                          m.role === "owner"
                            ? "bg-[var(--brand)] text-[var(--brand-text)]"
                            : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {m.role}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-3 whitespace-nowrap">
                        {isOwner && !isMe && (
                          <>
                            <form action={transferOwnership}>
                              <input type="hidden" name="code" value={code} />
                              <input type="hidden" name="user_id" value={m.user_id} />
                              <ConfirmButton
                                message={`Make ${m.display_name || m.email} the owner? You'll become an admin and can't undo this yourself.`}
                                className={smallButton}
                              >
                                Make owner
                              </ConfirmButton>
                            </form>
                            <form action={removeMember}>
                              <input type="hidden" name="code" value={code} />
                              <input type="hidden" name="user_id" value={m.user_id} />
                              <ConfirmButton message={`Remove ${m.display_name || m.email} from ${name}?`}>Remove</ConfirmButton>
                            </form>
                          </>
                        )}
                        {!isOwner && isMe && (
                          <form action={leaveTeam}>
                            <input type="hidden" name="code" value={code} />
                            <ConfirmButton message={`Leave ${name}? You'll need a new join link to come back.`}>Leave team</ConfirmButton>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
