import { NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { skeletonRevealClass } from "@/components/loading/skeletonReveal";
import { cn } from "@/lib/utils";
import { PageContainer } from "@/components/layouts/PagePrimitives";

/** Hackathon detail placeholder: layout loading state, route fallback and bootstrap content. */
export function ContestDetailLoadingCard({
  translate,
}: {
  translate?: (key: string, options?: Record<string, unknown>) => string;
}) {
  return (
    <div
      className={cn("pb-10", skeletonRevealClass())}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={translate ? translate("detail.loading.title") : "Loading"}
    >
      <PageContainer width="default" className="px-0 pb-0 pt-0 sm:px-6 sm:pt-5 lg:px-0 lg:pt-0 lg:pb-0">
        <Skeleton className="mb-4xl h-8 w-32" />
        <div className="mobile-bleed-surface">
          <Skeleton className="aspect-[21/9] w-full rounded-xl" />
          <div className="flex flex-col gap-4 px-4 pt-6 sm:px-0 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-[34px] w-3/4 max-w-xl" />
              <Skeleton className="mt-3 h-5 w-full max-w-[640px] lg:mt-4" />
              <Skeleton className="mt-4 h-8 w-64 max-w-full lg:mt-8" />
            </div>
            <Separator className="lg:hidden" />
            <div className="flex w-full items-center justify-end gap-4 sm:w-auto lg:shrink-0">
              <Skeleton className="h-11 flex-1 rounded-lg sm:w-28 sm:flex-none lg:h-8" />
              <Skeleton className="size-10 shrink-0 rounded-full" />
            </div>
          </div>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-[22px] w-40" />
              <Skeleton className="h-[34px] w-32" />
            </div>
          ))}
        </div>
        <div className="mt-6 flex gap-2 overflow-hidden lg:mt-8">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-24 shrink-0 rounded-full" />
          ))}
        </div>
      </PageContainer>
    </div>
  );
}

export function ContestDetailErrorCard({
  translate,
  error,
}: {
  translate: (key: string, options?: Record<string, unknown>) => string;
  error: string | null;
}) {
  return (
    <PageContainer width="default">
      <Card>
        <CardContent className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
          <div className="rounded-full border border-destructive/20 bg-destructive/10 px-3 py-1 text-xs font-medium uppercase tracking-wide text-destructive">
            {translate("detail.errors.deleteAccessDeniedTitle")}
          </div>
          <div className="text-base font-medium text-foreground">
            {error || translate("detail.errors.deleteAccessDeniedFallback")}
          </div>
          <div className="mt-2 max-w-xl text-sm text-foreground-muted">
            {translate("detail.errorState.description")}
          </div>
          <Button
            render={<NavLink to="/hackathons" />}
            nativeButton={false}
            variant="cta" hierarchy="tertiary"
            className="mt-4"
          >
            {translate("detail.errorState.backToList")}
          </Button>
        </CardContent>
      </Card>
    </PageContainer>
  );
}

export function ContestDetailWorkspaceAccessDenied({
  translate,
  contestId,
}: {
  translate: (key: string, options?: Record<string, unknown>) => string;
  contestId: string;
}) {
  return (
    <PageContainer width="default">
      <Card>
        <CardContent className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
          <div className="text-base font-medium text-foreground">
            {translate("detail.errors.workspaceAccessDenied")}
          </div>
          <Button
            render={<NavLink to={`/hackathons/${contestId}`} />}
            nativeButton={false}
            variant="cta" hierarchy="tertiary"
            className="mt-4"
          >
            {translate("workspace.manage.backToContestPage")}
          </Button>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
