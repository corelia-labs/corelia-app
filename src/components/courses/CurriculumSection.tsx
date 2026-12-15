import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "gsap";
import { CaretDown } from "@phosphor-icons/react";
import { Action } from "@/components/ui/action";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Một chương đóng/mở được trong danh sách bài học. Dùng chung cho Learn và Course Detail. */
export function CurriculumSection({
  partLabel,
  title,
  defaultOpen = true,
  headerClassName,
  bodyClassName,
  children,
}: {
  partLabel: string;
  title: string;
  defaultOpen?: boolean;
  headerClassName?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [startsClosed] = useState(!defaultOpen);
  const regionRef = useRef<HTMLDivElement>(null);
  const previousOpen = useRef(open);
  const regionId = useId();

  // Animates only real open/close changes, so the first render and StrictMode re-runs stay still.
  useLayoutEffect(() => {
    const region = regionRef.current;
    if (!region || previousOpen.current === open) return;
    previousOpen.current = open;
    gsap.killTweensOf(region);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(region, open ? { clearProps: "display,height,overflow" } : { display: "none" });
      return;
    }
    gsap.set(region, { display: "block", overflow: "hidden" });
    if (open) {
      gsap.fromTo(region, { height: 0 }, { height: "auto", duration: 0.28, ease: "power3.out", clearProps: "display,height,overflow" });
    } else {
      gsap.to(region, { height: 0, duration: 0.2, ease: "power2.in", onComplete: () => gsap.set(region, { display: "none" }) });
    }
  }, [open]);

  return (
    <section data-open={open} className="flex flex-col [[data-open=false]+&]:-mt-px">
      <div className={cn("border-y border-border", headerClassName)}>
        <Action
          type="button"
          size="large"
          className="cursor-pointer rounded-md hover:rounded-md hover:bg-transparent [&_span]:transition-colors hover:[&_span:not([data-slot=badge]_*)]:text-button-secondary-foreground"
          label={
            <span className="flex min-w-0 items-center gap-md">
              <Badge size="small" color="gray" variant="filled" className="h-5">
                {partLabel}
              </Badge>
              <span className="min-w-0 truncate">{title}</span>
            </span>
          }
          aria-expanded={open}
          aria-controls={regionId}
          onClick={() => setOpen((value) => !value)}
          trailingGroup={
            <CaretDown aria-hidden weight="duotone" className={cn("size-4 transition-transform", !open && "-rotate-90")} />
          }
        />
      </div>
      <div ref={regionRef} id={regionId} inert={!open} style={startsClosed ? { display: "none" } : undefined}>
        <div className={cn("flex flex-col px-lg pt-md [section:not(:last-child)_&]:pb-md", bodyClassName)}>{children}</div>
      </div>
    </section>
  );
}
