import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading content"
      className="flex flex-col gap-12 pb-12"
    >
      <span className="sr-only">Loading content</span>

      {/* Subtle top indeterminate progress hairline */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] z-[60] bg-primary/20 editorial-shimmer"
      />

      {/* Hero Skeleton matching app/page.tsx */}
      <section className="liquid-glass-reading rounded-[32px] p-7 sm:p-10 md:p-14">
        <div className="max-w-3xl space-y-5">
          <Skeleton className="h-6 w-56 rounded-full" />
          <div className="space-y-3">
            <Skeleton className="h-10 sm:h-12 w-full max-w-2xl rounded-2xl" />
            <Skeleton className="h-10 sm:h-12 w-4/5 max-w-xl rounded-2xl" />
          </div>
          <Skeleton className="h-5 w-full max-w-lg rounded-lg" />
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Skeleton className="h-11 w-full sm:w-40 rounded-full" />
            <Skeleton className="h-11 w-full sm:w-44 rounded-full" />
          </div>
        </div>
      </section>

      {/* Featured + Articles Grid Skeleton */}
      <section className="space-y-8">
        <div className="flex items-center gap-4">
          <Skeleton className="h-8 w-44 rounded-xl" />
          <div className="h-px bg-border/70 flex-1" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Featured Lead Card Skeleton */}
          <div className="sm:col-span-2 lg:col-span-3 liquid-glass rounded-[26px] overflow-hidden md:grid md:grid-cols-12">
            <div className="p-2.5 pb-0 md:col-span-6 md:p-3">
              <Skeleton className="aspect-video w-full md:h-full md:min-h-[260px] rounded-[18px]" />
            </div>
            <div className="md:col-span-6 flex flex-col justify-between">
              <div className="p-5 space-y-3.5">
                <Skeleton className="h-3.5 w-36 rounded-md" />
                <Skeleton className="h-8 w-11/12 rounded-xl" />
                <Skeleton className="h-8 w-3/4 rounded-xl" />
                <Skeleton className="h-4 w-full rounded-md" />
                <div className="flex gap-2 pt-1">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-white/20 dark:border-white/10 flex items-center gap-3">
                <Skeleton className="h-7 w-7 rounded-full" />
                <Skeleton className="h-4 w-28 rounded-md" />
              </div>
            </div>
          </div>

          {/* Grid Card Skeletons */}
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="liquid-glass rounded-[26px] overflow-hidden flex flex-col"
            >
              <div className="p-2.5 pb-0">
                <Skeleton className="aspect-video w-full rounded-[18px]" />
              </div>
              <div className="p-5 space-y-3 flex-1">
                <Skeleton className="h-3.5 w-32 rounded-md" />
                <Skeleton className="h-6 w-full rounded-lg" />
                <Skeleton className="h-4 w-5/6 rounded-md" />
              </div>
              <div className="px-5 py-3.5 border-t border-white/20 dark:border-white/10 flex items-center gap-3">
                <Skeleton className="h-7 w-7 rounded-full" />
                <Skeleton className="h-4 w-24 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
