import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MarqueeProps {
  children: ReactNode;
  className?: string;
  reverse?: boolean;
  pauseOnHover?: boolean;
  durationSeconds?: number;
}

/**
 * Infinite horizontal marquee with soft edge fades and desktop hover pause.
 */
export function Marquee({
  children,
  className,
  reverse = false,
  pauseOnHover = true,
  durationSeconds = 20,
}: MarqueeProps) {
  const trackStyle: CSSProperties = {
    animationName: reverse ? "marquee-scroll-reverse" : "marquee-scroll",
    animationDuration: `${durationSeconds}s`,
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  };

  return (
    <div
      className={cn(
        "group relative flex w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]",
        className
      )}
    >
      <div
        style={trackStyle}
        className={cn(
          "marquee-track flex w-max shrink-0 items-center gap-3 pr-3 will-change-transform",
          pauseOnHover &&
            "[@media(hover:hover)]:group-hover:[animation-play-state:paused]"
        )}
      >
        <div className="flex shrink-0 items-center gap-3">{children}</div>
        <div className="flex shrink-0 items-center gap-3" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}
