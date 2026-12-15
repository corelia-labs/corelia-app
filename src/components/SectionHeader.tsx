import type { ComponentProps, ReactNode } from "react";

import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

/** Khung thẻ có viền cho một nhóm nội dung ở cột bên. */
export function SectionCard({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("flex flex-col gap-2.5 rounded-2xl border border-border px-4 pb-4 pt-3", className)}
      {...props}
    />
  );
}

/** Tiêu đề nhóm: tiêu đề (kèm icon nếu có), hành động bên phải và đường kẻ. */
export function SectionHeader({
  title,
  titleId,
  icon,
  action,
  className,
}: {
  title: ReactNode;
  titleId?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {icon}
          <h2 id={titleId} data-profile-heading className="text-base font-medium text-foreground">{title}</h2>
        </div>
        {action}
      </div>
      <Separator className="border-border" />
    </header>
  );
}
