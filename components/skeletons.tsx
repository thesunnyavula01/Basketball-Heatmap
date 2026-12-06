// Loading placeholders shaped like the real pages, so nothing jumps when data arrives.

function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

export function BannerSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-[var(--brand)] px-5 py-5 opacity-80 sm:px-6">
      <div className="h-16 w-16 shrink-0 animate-pulse rounded-lg bg-white/20 sm:h-20 sm:w-20" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-32 animate-pulse rounded bg-white/20" />
        <div className="h-7 w-56 max-w-full animate-pulse rounded bg-white/25" />
        <div className="h-3 w-24 animate-pulse rounded bg-white/20" />
      </div>
    </div>
  );
}

export function PanelSkeleton({ className, rows = 4 }: { className?: string; rows?: number }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 ${className ?? ""}`}>
      <div className="border-b-2 border-[var(--brand)] px-4 py-3">
        <Bar className="h-4 w-32" />
      </div>
      <div className="space-y-3 p-4">
        {Array.from({ length: rows }, (_, i) => (
          <Bar key={i} className={`h-4 ${i % 3 === 2 ? "w-2/3" : "w-full"}`} />
        ))}
      </div>
    </div>
  );
}

/** A panel holding a court-shaped block (50 × 47 ft). */
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 ${className ?? ""}`}>
      <div className="border-b-2 border-[var(--brand)] px-4 py-3">
        <Bar className="h-4 w-40" />
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <Bar className="h-9 w-32" />
          <Bar className="h-9 w-28" />
          <Bar className="h-9 w-40" />
        </div>
        <div className="mx-auto aspect-[53/50] max-w-2xl animate-pulse rounded-xl bg-zinc-800/80" />
      </div>
    </div>
  );
}

export function PageSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading">
      {children}
    </main>
  );
}
