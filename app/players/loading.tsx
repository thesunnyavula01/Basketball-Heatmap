import { PageSkeleton, PanelSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <div className="h-7 w-64 max-w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <PanelSkeleton rows={10} />
    </PageSkeleton>
  );
}
