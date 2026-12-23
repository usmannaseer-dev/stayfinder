import { ListingGridSkeleton } from '@/components/skeletons';

export default function HomeLoading() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto h-36 max-w-3xl animate-pulse rounded-3xl bg-muted" />
      <ListingGridSkeleton count={12} />
    </div>
  );
}
