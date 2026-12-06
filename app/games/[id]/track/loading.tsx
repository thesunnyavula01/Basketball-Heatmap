export default function Loading() {
  return (
    <main className="flex-1 bg-zinc-100 dark:bg-zinc-950" aria-busy="true" aria-label="Loading">
      <div className="mx-auto max-w-7xl space-y-3 px-3 py-3">
        <div className="h-16 animate-pulse rounded-xl bg-[var(--brand)] opacity-70" />
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
          <div className="aspect-[53/50] animate-pulse rounded-xl bg-zinc-800/80" />
          <div className="space-y-3">
            <div className="h-48 animate-pulse rounded-xl bg-white dark:bg-zinc-900" />
            <div className="h-40 animate-pulse rounded-xl bg-white dark:bg-zinc-900" />
          </div>
        </div>
      </div>
    </main>
  );
}
