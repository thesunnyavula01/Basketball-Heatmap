import Link from "next/link";

export const metadata = { title: "Not found · Shot Chart" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <div className="font-mono text-6xl font-black text-[var(--brand)] dark:text-zinc-300">404</div>
      <h1 className="mt-2 text-2xl font-black tracking-tight">Nothing here</h1>
      <p className="mt-2 text-sm text-zinc-500">
        That team, player, game or page doesn&apos;t exist. The link may be incomplete, or the team may have made a new
        share link. Ask whoever sent it for the current one.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90">
          Go to Shot Chart
        </Link>
      </div>
    </main>
  );
}
