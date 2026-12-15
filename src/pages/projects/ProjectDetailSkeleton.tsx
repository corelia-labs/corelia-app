import { Skeleton } from "@/components/ui/skeleton";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";

/** Project detail placeholder: page loading state, route fallback and bootstrap content. */
export function ProjectDetailSkeleton() {
  return (
    <div
      className={cn("container-app pb-6 pt-4 sm:py-8", skeletonRevealClass())}
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading</span>
      <Skeleton className="mb-6 h-8 w-40" />
      <div className="flex flex-col gap-5 border-b border-border-subtle pb-8 sm:flex-row sm:items-start">
        <Skeleton className="size-24 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <Skeleton className="mt-2 h-[43px] w-2/3" />
          <Skeleton className="mt-3 h-[18px] w-full max-w-3xl" />
        </div>
      </div>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-6 flex h-[45px] items-center border-b border-border-subtle">
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </div>
  );
}
