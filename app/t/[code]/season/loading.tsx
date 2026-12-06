import { ChartSkeleton, PageSkeleton, PanelSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="space-y-2">
        <div className="h-7 w-72 max-w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-4 w-56 max-w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <ChartSkeleton />
      <div className="grid gap-6 lg:grid-cols-3">
        <PanelSkeleton className="lg:col-span-2" rows={8} />
        <PanelSkeleton rows={5} />
      </div>
    </PageSkeleton>
  );
}
