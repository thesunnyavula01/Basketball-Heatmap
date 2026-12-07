import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getMyTeams, textOn } from "@/lib/team";

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;

  // If Supabase's email link lands here (e.g. the redirect wasn't allow-listed),
  // pass its token on to the confirm route so the user still gets signed in.
  const code = typeof params.code === "string" ? params.code : null;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : null;
  if (code || tokenHash) {
    const qs = new URLSearchParams();
    if (code) qs.set("code", code);
    if (tokenHash) qs.set("token_hash", tokenHash);
    if (typeof params.type === "string") qs.set("type", params.type);
    redirect(`/auth/confirm?${qs}`);
  }

  const confirmed = params.confirmed === "1";
  const user = await getCurrentUser();
  if (!user) return <Landing confirmed={confirmed} />;

  const teams = await getMyTeams();
  const notice =
    params.notice === "team_deleted"
      ? "Team deleted."
      : params.notice === "left_team"
        ? "You left the team."
        : confirmed
          ? "Email confirmed. You're signed in. Create your team to get started."
          : params.welcome === "1"
          ? "Password saved. You're all set."
          : null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">My teams</h1>
          <p className="text-sm text-zinc-500">Signed in as {user.email}</p>
        </div>
        <Link
          href="/teams/new"
          className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90"
        >
          + Create a team
        </Link>
      </div>

      {notice && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {notice}
        </p>
      )}

      {teams.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
          <p className="text-lg font-semibold">You&apos;re not on a team yet.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">
            Create your team to start tracking shots. If a coach sent you a join link, open it to join their team as an admin.
          </p>
          <Link
            href="/teams/new"
            className="mt-5 inline-block rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90"
          >
            Create a team
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {teams.map((t) => (
            <li key={t.id} className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
              <Link
                href={`/t/${t.share_code}`}
                className="flex items-center gap-3 border-b-4 px-4 py-3"
                style={{ backgroundColor: t.primary_color, borderColor: t.secondary_color, color: textOn(t.primary_color) }}
              >
                {t.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- arbitrary external logo URL
                  <img src={t.logo_url} alt="" className="h-10 w-10 shrink-0 rounded bg-white/90 object-contain p-0.5" />
                ) : (
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded text-lg font-black"
                    style={{ backgroundColor: t.secondary_color, color: t.primary_color }}
                  >
                    {t.name.slice(0, 1)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-extrabold">
                    {t.name} {t.mascot}
                  </span>
                  {t.school && <span className="block truncate text-xs opacity-80">{t.school}</span>}
                </span>
              </Link>
              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {t.role}
                </span>
                <span className="flex gap-4">
                  <Link href={`/t/${t.share_code}`} className="font-medium text-zinc-600 hover:underline dark:text-zinc-300">
                    View
                  </Link>
                  <Link href={`/t/${t.share_code}/manage`} className="font-semibold text-[var(--brand)] hover:underline dark:text-inherit">
                    Manage
                  </Link>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Landing({ confirmed }: { confirmed: boolean }) {
  const steps = [
    { title: "Create your team", body: "Name, colors and logo. Every page follows your colors." },
    { title: "Add players and games", body: "Build the roster, schedule games, add seasons as you go." },
    { title: "Tap the court", body: "Log every shot live on a phone or tablet, even when the gym Wi-Fi drops." },
    { title: "Share the link", body: "Parents and players see shot charts, heatmaps and box scores. No account needed." },
  ];
  return (
    <main className="flex-1">
      {confirmed && (
        <p role="status" className="bg-emerald-50 px-4 py-3 text-center text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Email confirmed. <Link href="/login" className="font-semibold underline">Sign in</Link> to continue.
        </p>
      )}
      <section className="bg-zinc-950 text-white">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:py-24">
          <h1 className="max-w-2xl text-4xl font-black tracking-tight sm:text-5xl">Shot charts and heatmaps for your basketball team.</h1>
          <p className="mt-4 max-w-xl text-lg text-zinc-300">
            Track every shot by tapping a court, then share live charts, zone heatmaps and box scores with one link.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="rounded-md bg-[var(--brand-2)] px-5 py-2.5 font-bold text-zinc-900 hover:opacity-90">
              Create a free account
            </Link>
            <Link href="/login" className="rounded-md border border-white/30 px-5 py-2.5 font-semibold hover:bg-white/10">
              Sign in
            </Link>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <div key={s.title} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand)] font-mono text-sm font-black text-[var(--brand-text)]">
              {i + 1}
            </div>
            <h2 className="mt-3 font-bold">{s.title}</h2>
            <p className="mt-1 text-sm text-zinc-500">{s.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
