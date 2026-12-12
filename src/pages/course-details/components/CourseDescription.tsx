import { useTranslation } from "react-i18next";
import { Markdown } from "@/components/markdown/Markdown";

interface CourseDescriptionProps {
  description: string;
  isExternalAggregated?: boolean;
  externalSourceUrls?: string[];
  externalSourceAttributionNote?: string | null;
}

export function CourseDescription({
  description,
  isExternalAggregated,
  externalSourceUrls,
  externalSourceAttributionNote,
}: CourseDescriptionProps) {
  const { t } = useTranslation("courses");
  const links = (externalSourceUrls ?? []).map((x) => x.trim()).filter(Boolean);
  const note = (externalSourceAttributionNote ?? "").trim();
  const shouldShowAttribution = Boolean(isExternalAggregated) && (links.length > 0 || note);
  if (!description?.trim() && !shouldShowAttribution) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-display text-heading-medium text-foreground dark:text-[var(--neutral-200)]">
        {String(t("detail.courseDetail.overview.title"))}
      </h3>
      {description?.trim() ? <Markdown content={description} variant="lesson" /> : null}
      {shouldShowAttribution ? (
        <div className="rounded-md border border-border-subtle bg-surface-raised p-4">
          <p className="text-sm font-medium text-foreground">Sources & Attribution</p>
          {note ? <p className="mt-1 text-sm text-foreground-muted">{note}</p> : null}
          {links.length > 0 ? (
            <ul className="mt-2 space-y-1 text-sm">
              {links.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {url}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
