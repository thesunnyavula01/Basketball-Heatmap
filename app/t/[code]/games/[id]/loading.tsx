import { BannerSkeleton, ChartSkeleton, PageSkeleton, PanelSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <BannerSkeleton />
      <div className="grid gap-6 lg:grid-cols-5">
        <PanelSkeleton className="lg:col-span-3" rows={10} />
        <ChartSkeleton className="lg:col-span-2" />
      </div>
    </PageSkeleton>
  );
}
