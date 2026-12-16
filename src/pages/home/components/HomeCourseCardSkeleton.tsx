import { Skeleton } from "@/components/ui/skeleton";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";

/** Placeholder sized like the shared course card (PublicCourseCard). */
export function HomeCourseCardSkeletonRow({ count = 2, showProgress = false }: { count?: number; showProgress?: boolean }) {
  return (
    <div className={cn("mt-4 flex flex-wrap items-start gap-6", skeletonRevealClass())} role="status" aria-busy="true">
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="min-w-[240px] max-w-none flex-[1_1_100%] sm:max-w-[335px] sm:flex-[1_1_240px] @min-[504px]:@max-[807px]:flex-[1_1_240px]!"
        >
          <Skeleton className="aspect-video w-full rounded-xl" />
          <div className="flex flex-col px-md py-xl">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-[22px] w-3/4" />
              <Skeleton className="h-5 w-1/2" />
            </div>
            {showProgress ? (
              <div className="flex h-5 items-center">
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
