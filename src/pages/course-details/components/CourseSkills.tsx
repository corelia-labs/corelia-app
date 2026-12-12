import { WarningCircle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";

import { SkillTag } from "@/components/skills/SkillTag";
import { TooltipPreview } from "@/components/ui/tooltip";

interface CourseSkillsProps {
  skills: string[];
}

export function CourseSkills({ skills }: CourseSkillsProps) {
  const { t } = useTranslation("courses");
  const items = Array.from(
    new Map(
      skills
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => [item.toLocaleLowerCase(), item] as const),
    ).values(),
  );
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1.5">
        <h3 className="font-display text-heading-medium text-foreground dark:text-[var(--neutral-200)]">
          {String(t("detail.courseDetail.skills.title"))}
        </h3>
        <span className="relative h-5 w-6 shrink-0">
          <TooltipPreview
            arrow="bottom-center"
            side="top"
            triggerLabel={String(t("detail.courseDetail.skills.subtitle"))}
            triggerClassName="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-foreground-subtle [@media(pointer:coarse)]:size-11"
            trigger={<WarningCircle className="size-5" weight="duotone" aria-hidden />}
          >
            {String(t("detail.courseDetail.skills.subtitle"))}
          </TooltipPreview>
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <SkillTag key={item}>
            {item}
          </SkillTag>
        ))}
      </div>
    </section>
  );
}
