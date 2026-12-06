import { PanelSkeleton } from "@/components/skeletons";

// Shown inside the admin layout, under its tabs.
export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <PanelSkeleton rows={6} />
    </div>
  );
}
