export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface p-0 shadow-[var(--shadow-card)]">
      <div className="aspect-[4/3] w-full animate-pulse bg-muted" />
      <div className="space-y-2.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-14 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
        <div className="pt-1">
          <div className="h-4 w-28 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}

export function ListingGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <ListingCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function ListingDetailSkeleton() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-10">
      <div className="space-y-2">
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        <div className="aspect-[16/10] animate-pulse rounded-2xl bg-muted lg:col-span-2 lg:row-span-2 lg:aspect-auto lg:h-[420px]" />
        <div className="hidden h-[204px] animate-pulse rounded-2xl bg-muted lg:block" />
        <div className="hidden h-[204px] animate-pulse rounded-2xl bg-muted lg:block" />
        <div className="hidden h-[204px] animate-pulse rounded-2xl bg-muted lg:block" />
        <div className="hidden h-[204px] animate-pulse rounded-2xl bg-muted lg:block" />
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-6 w-1/2 animate-pulse rounded bg-muted" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
          <div className="h-36 w-full animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}

export function MapSkeleton() {
  return (
    <div className="flex h-full min-h-[380px] w-full items-center justify-center rounded-2xl border border-border bg-muted/80">
      <div className="space-y-2 text-center">
        <div className="mx-auto h-8 w-8 animate-pulse rounded-full bg-brand-primary/20" />
        <p className="text-xs font-medium text-ink-muted">Loading interactive vector map…</p>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-2">
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/5 animate-pulse rounded bg-muted" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function AiChatSkeleton() {
  return (
    <div className="space-y-3 rounded-2xl border border-brand-primary/20 bg-brand-primary-soft/40 p-4">
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 animate-pulse rounded-full bg-brand-primary" />
        <div className="h-3.5 w-44 animate-pulse rounded bg-brand-primary/20" />
      </div>
      <div className="space-y-2">
        <div className="h-3.5 w-full animate-pulse rounded bg-surface" />
        <div className="h-3.5 w-5/6 animate-pulse rounded bg-surface" />
        <div className="h-3.5 w-2/3 animate-pulse rounded bg-surface" />
      </div>
    </div>
  );
}
