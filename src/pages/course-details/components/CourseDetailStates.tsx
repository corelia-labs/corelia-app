import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";

/** Title row and divider of a sidebar card, same geometry as `SectionHeader`. */
function SidebarHeadingSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-6 items-center gap-2.5">
        <Skeleton className="size-5" />
        <Skeleton className="h-4 w-28" />
      </div>
      <Separator className="border-border" />
    </div>
  );
}

/** Mirrors the course detail layout: breadcrumb, hero, sticky sidebar cards and the overview tab. */
export function CourseDetailLoading() {
  const { t } = useTranslation("courses");
  return (
    <div
      className={cn("course-detail-page container-app pb-6 pt-0 sm:py-8", skeletonRevealClass())}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">{String(t("detail.loadingCourse"))}</span>

      <div className="mb-8 flex h-8 items-center gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="size-4" />
        <Skeleton className="h-4 w-48" />
      </div>

      <div className="mobile-bleed-grid grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-x-12 lg:gap-y-8">
        <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-[37px] w-3/4" />
            <div className="flex h-[45px] max-w-[640px] flex-col justify-center gap-2.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
            <div className="flex h-[29px] items-center gap-3">
              <Skeleton className="h-[25px] w-24 rounded-full" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-20" />
            </div>
            <Skeleton className="h-6 w-24" />
          </div>
          <Skeleton className="mobile-bleed-surface aspect-video w-full rounded-none" />
        </div>

        <div className="flex flex-col gap-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="flex flex-col gap-2.5 rounded-2xl border border-border px-4 pb-4 pt-3">
            <SidebarHeadingSkeleton />
            <Skeleton className="aspect-video w-full rounded-md" />
            <Skeleton className="h-8 w-full rounded-md" />
          </div>
          <div className="flex flex-col gap-2.5 rounded-2xl border border-border px-4 pb-4 pt-3">
            <SidebarHeadingSkeleton />
            <div className="flex flex-col gap-6">
              {["h-5 w-28", "h-6 w-36", "h-5 w-32"].map((valueClass) => (
                <div key={valueClass} className="flex flex-col gap-2.5">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className={valueClass} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <div className="flex gap-2 pt-5">
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-28 rounded-full" />
            <Skeleton className="h-9 w-36 rounded-full" />
          </div>
          <div className="mt-8 flex flex-col gap-6">
            <Skeleton className="h-[34px] w-52" />
            <div className="flex flex-col gap-8">
              <div className="flex flex-col gap-2.5">
                <Skeleton className="h-[22px] w-28" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
              <div className="flex flex-col gap-2.5">
                <Skeleton className="h-[22px] w-52" />
                <div className="grid gap-x-10 gap-y-6 rounded-lg bg-sidebar p-6 sm:grid-cols-2">
                  {Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} className="h-11 w-full" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CourseDetailError({ message }: { message?: string | null }) {
  const { t } = useTranslation("courses");
  return (
    <div className="container-app pb-6 pt-0 sm:py-8">
      <div className="rounded-md border border-destructive/20 bg-destructive/10 p-5 shadow-sm">
        <p className="text-sm font-medium text-destructive">
          {message ?? String(t("detail.notFound"))}
        </p>
        <Link
          to="/courses"
          className="mt-4 inline-flex items-center gap-2 text-sm text-foreground transition-colors duration-150 hover:text-primary"
        >
          <ArrowLeft className="size-4" />{" "}
          {String(t("detail.courseDetail.backToCoursesList"))}
        </Link>
      </div>
    </div>
  );
}
