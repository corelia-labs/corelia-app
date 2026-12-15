import { useTranslation } from "react-i18next";
import { Check } from "@phosphor-icons/react";

interface CourseLearningOutcomesProps {
  outcomes: string[];
}

export function CourseLearningOutcomes({
  outcomes,
}: CourseLearningOutcomesProps) {
  const { t } = useTranslation("courses");
  const items = outcomes.map((item) => item.trim()).filter(Boolean);
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-display text-heading-medium text-foreground dark:text-[var(--neutral-200)]">
        {String(t("detail.courseDetail.learningOutcomes.title"))}
      </h3>
      <ul className="grid grid-cols-1 gap-x-10 gap-y-6 rounded-md bg-sidebar p-6 sm:grid-cols-2">
        {items.map((item, idx) => (
          <li key={`${idx}-${item}`} className="flex items-start gap-3 text-foreground dark:text-[var(--neutral-200)]">
            <span className="flex size-5 shrink-0 items-center justify-center">
              <Check aria-hidden weight="bold" className="size-4" />
            </span>
            <span className="min-w-0 flex-1 font-body text-body-large">
              {item}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
