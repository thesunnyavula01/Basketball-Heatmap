import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { getCurrentUser } from "@/lib/auth";

export function SiteHeader() {
  return (
    <header className="bg-[var(--brand)] text-white">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-extrabold tracking-tight">
          Shot Chart
        </Link>
        <Suspense fallback={<span className="text-sm opacity-70">…</span>}>
          <AccountMenu />
        </Suspense>
      </div>
    </header>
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
