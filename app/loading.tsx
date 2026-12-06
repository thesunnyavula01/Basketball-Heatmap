import { BannerSkeleton, ChartSkeleton, PageSkeleton, PanelSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <BannerSkeleton />
      <div className="grid gap-6 lg:grid-cols-3">
        <ChartSkeleton className="lg:col-span-2" />
        <div className="space-y-6">
          <PanelSkeleton rows={3} />
          <PanelSkeleton rows={4} />
        </div>
      </div>
    </PageSkeleton>
  );
}
