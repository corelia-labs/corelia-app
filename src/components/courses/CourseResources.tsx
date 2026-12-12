import { ArrowUpRight } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { Action } from "@/components/ui/action";
import { visibleCourseResources } from "@/features/courses/courseResources";
import { cn } from "@/lib/utils";
import { CourseResourceIcon } from "./CourseResourceIcon";

export function CourseResources({ resources, showEmpty = false, className }: {
  resources: unknown;
  showEmpty?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("courses");
  const items = visibleCourseResources(resources);
  if (!items.length && !showEmpty) return null;
  return (
    <section className={cn("flex flex-col gap-6", className)}>
      <h2 data-course-heading className="font-display text-foreground dark:text-[var(--neutral-200)]">{t("courseResources.title")}</h2>
      {items.length ? (
        <ul className="-mx-lg flex flex-col gap-md">
          {items.map((resource, index) => (
            <li key={index}>
              <Action
                size="large"
                multiline
                nativeButton={false}
                render={<a href={resource.url} target="_blank" rel="noopener noreferrer" />}
                icon={<CourseResourceIcon icon={resource.icon} />}
                label={resource.title}
                trailingGroup={
                  <>
                    <ArrowUpRight className="size-4" weight="duotone" aria-hidden />
                    <span className="sr-only">{t("courseResources.opensNewTab")}</span>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      ) : <p className="text-body-large text-foreground-subtle">{t("courseResources.empty")}</p>}
    </section>
  );
}
