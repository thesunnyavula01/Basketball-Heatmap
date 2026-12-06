import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { getCurrentUser } from "@/lib/auth";

const navLink = "whitespace-nowrap rounded-md px-3 py-1.5 font-medium hover:bg-white/15";

/** Header for the app's own pages: home, sign in, create or join a team. */
export function AppHeader() {
  return (
    <header className="border-b-4 border-[var(--brand-2)] bg-[var(--brand)] text-[var(--brand-text)]">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <span aria-hidden className="inline-block h-6 w-6 rounded-full border-2 border-current" />
          Shot Chart
        </Link>
        <Suspense fallback={<span className="text-sm opacity-70">…</span>}>
          <AccountMenu />
        </Suspense>
      </div>
    </header>
  );
}

/** Header for a team's pages, in the team's colors. */
export function TeamHeader({
  base,
  teamName,
  logoUrl,
  isMember,
}: {
  /** "/t/<share code>" */
  base: string;
  teamName: string;
  logoUrl: string | null;
  isMember: boolean;
}) {
  const links = (
    <>
      <Link href={`${base}/season`} className={navLink}>
        Shot charts
      </Link>
      <Link href={`${base}/players`} className={navLink}>
        Roster
      </Link>
      {isMember && (
        <Link href={`${base}/manage`} className={`${navLink} bg-white/10`}>
          Manage
        </Link>
      )}
    </>
  );

  return (
    <header className="border-b-4 border-[var(--brand-2)] bg-[var(--brand)] text-[var(--brand-text)]">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-5">
          <Link href={base} className="flex min-w-0 items-center gap-2 text-lg font-extrabold tracking-tight">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- arbitrary external logo URL
              <img src={logoUrl} alt="" className="h-8 w-8 shrink-0 rounded bg-white/90 object-contain p-0.5" />
            )}
            <span className="truncate">{teamName}</span>
          </Link>
          <nav className="hidden items-center gap-1 text-sm sm:flex">{links}</nav>
        </div>
        <Suspense fallback={<span className="text-sm opacity-70">…</span>}>
          <AccountMenu compact />
        </Suspense>
      </div>
      <nav className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-2 pb-1.5 text-sm sm:hidden">{links}</nav>
    </header>
  );
}

async function AccountMenu({ compact = false }: { compact?: boolean }) {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <nav className="flex items-center gap-1 text-sm">
        <Link href="/login" className={navLink}>
          Sign in
        </Link>
        {!compact && (
          <Link href="/signup" className="rounded-md bg-white px-3 py-1.5 font-semibold text-zinc-900 hover:bg-zinc-100">
            Sign up
          </Link>
        )}
      </nav>
    );
  }

  return (
    <nav className="flex items-center gap-1 text-sm">
      {!compact && <span className="mr-2 hidden opacity-80 sm:inline">{user.displayName || user.email}</span>}
      <Link href="/" className={navLink}>
        My teams
      </Link>
      <form action={signOut}>
        <button type="submit" className={navLink}>
          Sign out
        </button>
      </form>
    </nav>
  );
}
