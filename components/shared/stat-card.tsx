import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  sub?: string;
  icon: LucideIcon;
  iconClassName?: string;
  href?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconClassName = "text-muted-foreground",
  href,
  className,
}: StatCardProps) {
  const card = (
    <Card
      className={cn(
        "h-full gap-2 py-3.5 sm:gap-3 sm:py-5",
        href &&
          "transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
        !href && className
      )}
    >
      <CardHeader className="flex flex-row items-start justify-between gap-2 px-3.5 pb-0 sm:items-center sm:px-5">
        <CardTitle className="min-w-0 text-[10px] leading-tight font-semibold tracking-wide text-muted-foreground uppercase sm:text-[11px] sm:tracking-wider">
          {label}
        </CardTitle>
        <Icon className={`size-4 shrink-0 ${iconClassName}`} />
      </CardHeader>
      <CardContent className="px-3.5 sm:px-5">
        <div className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
          {value}
        </div>
        {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className={cn("block h-full", className)}>
        {card}
      </Link>
    );
  }

  return card;
}
