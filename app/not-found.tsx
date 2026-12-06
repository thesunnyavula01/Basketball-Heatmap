import Link from "next/link";

export const metadata = { title: "Not found · Shot Chart" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <div className="font-mono text-6xl font-black text-[var(--brand)] dark:text-zinc-300">404</div>
      <h1 className="mt-2 text-2xl font-black tracking-tight">Nothing here</h1>
      <p className="mt-2 text-sm text-zinc-500">
        That player, game or page doesn&apos;t exist. It may have been removed, or the link may be incomplete.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90">
          Team home
        </Link>
        <Link href="/season" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900">
          Shot charts
        </Link>
        <Link href="/players" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900">
          Roster
        </Link>
      </div>
    </main>
  );
}
