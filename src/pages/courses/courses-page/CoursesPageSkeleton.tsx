import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";

/** Courses catalog placeholder: page loading state, route fallback and bootstrap content. */
export function CoursesPageSkeleton() {
  return (
    <div
      className={cn("course-catalog-page container-app pb-8 pt-6 sm:py-8", skeletonRevealClass())}
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading</span>
      <main className="mx-auto w-full max-w-[1072px]">
        <header className="mb-6">
          <Skeleton className="h-[34px] w-64 max-w-[80%] rounded-md" />
          <Skeleton className="mt-2 h-[22px] w-80 max-w-full rounded" />
        </header>
        <div className="space-y-4 xl:grid xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)] xl:items-center xl:gap-2 xl:space-y-0">
          <Skeleton className="h-10 w-full" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6 xl:gap-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="min-w-0">
                <Skeleton className="mb-2 h-4 w-20 rounded xl:hidden" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>
        <section className="mt-8">
        <div className="flex h-6 items-center gap-2.5">
          <Skeleton className="size-5 rounded" />
          <Skeleton className="h-5 w-6 rounded" />
          <Skeleton className="size-5 rounded-full" />
        </div>
        <Separator className="mt-3" />
        <div className="mobile-bleed-grid mt-4 grid grid-cols-[minmax(0,1fr)] justify-center gap-6 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex flex-col">
              <Skeleton className="aspect-video w-full rounded-xl" />
              <div className="flex flex-col gap-2 px-md py-xl">
                <Skeleton className="h-[22px] w-3/4 rounded" />
                <Skeleton className="h-5 w-1/2 rounded" />
              </div>
            </div>
          ))}
        </div>
        </section>
      </main>
    </div>
  );
}
