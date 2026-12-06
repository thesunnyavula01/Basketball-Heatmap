import { BannerSkeleton, ChartSkeleton, PageSkeleton, PanelSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <BannerSkeleton />
      <PanelSkeleton rows={2} />
      <div className="grid gap-6 lg:grid-cols-5">
        <ChartSkeleton className="lg:col-span-3" />
        <PanelSkeleton className="lg:col-span-2" rows={6} />
      </div>
    </PageSkeleton>
  );
}
