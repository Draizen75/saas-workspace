import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  sub?: string;
  icon: LucideIcon;
  iconClassName?: string;
  href?: string;
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconClassName = "text-muted-foreground",
  href,
}: StatCardProps) {
  const card = (
    <Card
      className={
        href
          ? "h-full transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          : "h-full"
      }
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="min-w-0 truncate text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {label}
        </CardTitle>
        <Icon className={`size-4 shrink-0 ${iconClassName}`} />
      </CardHeader>
      <CardContent>
        <div className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
          {value}
        </div>
        {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {card}
      </Link>
    );
  }

  return card;
}
