import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { getCurrentUser } from "@/lib/auth";

export function SiteHeader({ teamName, logoUrl }: { teamName: string | null; logoUrl: string | null }) {
  return (
    <header className="border-b-4 border-[var(--brand-2)] bg-[var(--brand)] text-[var(--brand-text)]">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-5">
          <Link href="/" className="flex min-w-0 items-center gap-2 text-lg font-extrabold tracking-tight">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- arbitrary external logo URL
              <img src={logoUrl} alt="" className="h-8 w-8 shrink-0 rounded bg-white/90 object-contain p-0.5" />
            )}
            <span className="truncate">{teamName ?? "Shot Chart"}</span>
          </Link>
          <nav className="hidden items-center gap-1 text-sm sm:flex">
            <NavLinks />
          </nav>
        </div>
        <Suspense fallback={<span className="text-sm opacity-70">…</span>}>
          <AccountMenu />
        </Suspense>
      </div>
      <nav className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-2 pb-1.5 text-sm sm:hidden">
        <NavLinks />
      </nav>
    </header>
  );
}

function NavLinks() {
  return (
    <>
      <Link href="/season" className="whitespace-nowrap rounded-md px-3 py-1.5 font-medium hover:bg-white/15">
        Shot charts
      </Link>
      <Link href="/players" className="whitespace-nowrap rounded-md px-3 py-1.5 font-medium hover:bg-white/15">
        Roster
      </Link>
    </>
  );
}

async function AccountMenu() {
  const user = await getCurrentUser();

  if (!user?.profile) {
    return (
      <Link href="/login" className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-white/15">
        Staff sign in
      </Link>
    );
  }

  return (
    <nav className="flex items-center gap-1 text-sm">
      <span className="mr-2 hidden opacity-80 sm:inline">
        {user.profile.display_name || user.email}
        {user.profile.role === "admin" && " · Admin"}
      </span>
      <Link href="/admin" className="rounded-md px-3 py-1.5 font-medium hover:bg-white/15">
        Staff
      </Link>
      <form action={signOut}>
        <button type="submit" className="rounded-md px-3 py-1.5 font-medium hover:bg-white/15">
          Sign out
        </button>
      </form>
    </nav>
  );
}
