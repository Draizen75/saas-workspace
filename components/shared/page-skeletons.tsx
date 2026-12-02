import { Skeleton } from "@/components/ui/skeleton";

export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-muted/25">
      <aside className="hidden w-60 shrink-0 border-r border-border/70 bg-muted/30 md:block">
        <div className="flex h-12 items-center justify-between border-b border-border/70 px-3">
          <div className="flex items-center gap-2">
            <Skeleton className="size-6 rounded-md" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <Skeleton className="size-6 rounded-md" />
        </div>
        <div className="space-y-6 p-3">
          <Skeleton className="h-12 w-full rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-8 w-full rounded-lg" />
            <Skeleton className="h-8 w-full rounded-lg" />
            <Skeleton className="h-8 w-full rounded-lg" />
            <Skeleton className="h-8 w-full rounded-lg" />
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col bg-background">
        <div className="flex h-12 items-center justify-between border-b border-border/70 px-4 sm:px-6">
          <Skeleton className="h-4 w-32" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-14 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        </div>
        <div className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:p-8">
          <DashboardSkeleton cards={4} />
        </div>
      </div>
    </div>
  );
}

export function OverviewContentSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="space-y-6">
      <div
        className={`grid grid-cols-2 gap-3 sm:gap-4 ${
          cards === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-14" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
      <div className="rounded-xl border border-border/80 bg-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-8 w-full shrink-0 rounded-lg sm:w-28" />
      </div>
    </div>
  );
}

export function ProjectsContentSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Skeleton className="h-9 w-full sm:w-64 rounded-lg" />
        <div className="flex flex-wrap items-center gap-1.5">
          <Skeleton className="h-6 w-12 rounded-md" />
          <Skeleton className="h-6 w-14 rounded-md" />
          <Skeleton className="h-6 w-16 rounded-md" />
          <Skeleton className="mt-1 h-8 w-full rounded-lg sm:mt-0 sm:ml-1 sm:w-28" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProjectTasksSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64 max-w-full" />
          </div>
          <Skeleton className="h-8 w-full rounded-lg sm:w-28" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-14" />
          </div>
        ))}
      </div>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-6 w-12 rounded-md" />
          <Skeleton className="h-6 w-28 rounded-md" />
          <Skeleton className="h-6 w-16 rounded-md" />
          <Skeleton className="h-6 w-16 rounded-md" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Skeleton className="h-9 w-full sm:w-48 rounded-lg" />
          <Skeleton className="h-8 w-full sm:w-36 rounded-lg" />
        </div>
      </div>
      <div className="rounded-xl border border-border/80 bg-card divide-y divide-border/70">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5"
          >
            <div className="space-y-1.5 min-w-0 flex-1">
              <Skeleton className="h-4 w-44 max-w-full" />
              <Skeleton className="h-3 w-28" />
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Skeleton className="h-7 w-[104px] rounded-lg sm:h-8 sm:w-36" />
              <Skeleton className="size-7 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PlatformBillingSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-8 w-36 rounded-lg" />
        <Skeleton className="h-8 w-36 rounded-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className={`rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3 ${
              i === 0 ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-14" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="h-6 w-14 rounded-md" />
          </div>
          <Skeleton className="h-9 w-full sm:w-64 rounded-lg" />
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <Skeleton className="h-4 w-44 max-w-full" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
              <Skeleton className="h-8 w-full rounded-lg sm:w-28" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlatformAuditSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        <div className="space-y-3 border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-36" />
          </div>
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <Skeleton className="h-9 w-full lg:max-w-xs rounded-lg" />
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-7 w-12 rounded-md" />
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-7 w-24 rounded-md" />
              <Skeleton className="h-7 w-14 rounded-md" />
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-7 w-14 rounded-md" />
            </div>
          </div>
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col justify-between gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <Skeleton className="h-4 w-56 max-w-full" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-4 w-24 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlatformUsersSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="size-4 rounded" />
            </div>
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        <div className="space-y-3 border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-7 w-32 rounded-md" />
          </div>
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <Skeleton className="h-9 w-full lg:max-w-xs rounded-lg" />
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-7 w-14 rounded-md" />
              <Skeleton className="h-7 w-24 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-md" />
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-7 w-16 rounded-md" />
            </div>
          </div>
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-44 max-w-full" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                </div>
              </div>
              <Skeleton className="size-8 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlatformTenantDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border/80 bg-card p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <Skeleton className="size-11 shrink-0 rounded-xl" />
            <div className="space-y-2 min-w-0">
              <Skeleton className="h-6 w-48 max-w-full" />
              <Skeleton className="h-3.5 w-64 max-w-full" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
            <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="size-4 rounded" />
            </div>
            <Skeleton className="h-7 w-12" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-64 max-w-full" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
        <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
          <div className="border-b border-border/70 px-5 py-4 space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-32" />
          </div>
          <div className="divide-y divide-border/70">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Skeleton className="size-8 shrink-0 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48 max-w-full" />
                  </div>
                </div>
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-destructive/30 bg-card p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
        <Skeleton className="h-8 w-full sm:w-36 rounded-lg" />
      </div>
    </div>
  );
}

export function PlatformTenantsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 sm:p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="size-4 rounded" />
            </div>
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        <div className="space-y-3 border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-7 w-28 rounded-md" />
          </div>
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <Skeleton className="h-9 w-full lg:max-w-xs rounded-lg" />
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-7 w-14 rounded-md" />
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-md" />
              <Skeleton className="h-7 w-14 rounded-md" />
              <Skeleton className="h-7 w-14 rounded-md" />
            </div>
          </div>
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-52 max-w-full" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                </div>
              </div>
              <Skeleton className="size-8 shrink-0 rounded-md self-center" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlatformListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-9 w-full sm:w-64 rounded-lg" />
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-44 max-w-full" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
              </div>
              <Skeleton className="h-7 w-24 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-muted/25">
      <div className="border-b border-border/70 bg-background">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Skeleton className="h-6 w-40" />
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <Skeleton className="h-3.5 w-32" />
        <div className="rounded-xl border border-border/80 bg-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <Skeleton className="size-12 rounded-full shrink-0" />
            <div className="space-y-2 flex-1 min-w-0">
              <Skeleton className="h-5 w-44 max-w-full" />
              <Skeleton className="h-3.5 w-56 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-5 w-28 rounded-full shrink-0" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-56 max-w-full" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
          <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-60 max-w-full" />
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        </div>
        <div className="rounded-xl border border-destructive/30 bg-card p-6 space-y-4">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-3.5 w-64 max-w-full" />
            <Skeleton className="h-8 w-full rounded-lg sm:w-32" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ListContentSkeleton({
  cards = 4,
  rows = 4,
  headerInCard = false,
}: {
  cards?: number;
  rows?: number;
  headerInCard?: boolean;
}) {
  return (
    <div className="space-y-6">
      <div
        className={`grid grid-cols-2 gap-3 sm:gap-4 ${
          cards === 4 ? "lg:grid-cols-4" : "sm:grid-cols-3"
        }`}
      >
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className={`rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3 ${
              cards === 3 && i === 0 ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-14" />
          </div>
        ))}
      </div>
      {!headerInCard && (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <Skeleton className="h-9 w-full sm:w-64 rounded-lg" />
          <div className="flex gap-1.5">
            <Skeleton className="h-6 w-12 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-md" />
          </div>
        </div>
      )}
      <div className="rounded-xl border border-border/80 bg-card">
        {headerInCard && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 px-4 py-3.5 sm:px-5">
            <Skeleton className="order-1 h-3.5 w-24" />
            <Skeleton className="order-2 h-8 w-28 rounded-lg lg:order-3" />
            <div className="order-3 flex w-full flex-wrap items-center gap-2 lg:order-2 lg:ml-auto lg:w-auto">
              <Skeleton className="h-8 w-full rounded-lg sm:w-52" />
              <Skeleton className="h-6 w-12 rounded-md" />
              <Skeleton className="h-6 w-16 rounded-md" />
              <Skeleton className="h-6 w-16 rounded-md" />
            </div>
          </div>
        )}
        <div className="divide-y divide-border/70">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-36 max-w-full" />
                  <Skeleton className="h-3 w-48 max-w-full" />
                </div>
              </div>
              <Skeleton className="h-6 w-16 rounded-full sm:h-8 sm:w-28 sm:rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div
        className={`grid grid-cols-2 gap-3 sm:gap-4 ${
          cards === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3"
          >
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-7 w-14" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
      <div className="rounded-xl border border-border/80 bg-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-8 w-full shrink-0 rounded-lg sm:w-28" />
      </div>
    </div>
  );
}

export function WorkspaceSelectorSkeleton() {
  return (
    <div className="min-h-screen bg-muted/25">
      <div className="border-b border-border/70 bg-background">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Skeleton className="h-6 w-36" />
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <Skeleton className="h-7 w-52 max-w-full" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-8 w-36 self-start rounded-lg sm:self-auto" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5 sm:p-5 sm:space-y-3"
            >
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-12" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border/80 bg-card p-5 space-y-4"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-lg" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-3 sm:px-6">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            # general
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Organization-wide realtime channel persisted in PostgreSQL.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-between p-4 sm:px-6">
        <div className="space-y-4">
          <div className="flex items-start gap-2.5">
            <Skeleton className="size-7 rounded-full" />
            <Skeleton className="h-12 w-56 rounded-2xl" />
          </div>
          <div className="flex items-start justify-end gap-2.5">
            <Skeleton className="h-10 w-44 rounded-2xl" />
            <Skeleton className="size-7 rounded-full" />
          </div>
          <div className="flex items-start gap-2.5">
            <Skeleton className="size-7 rounded-full" />
            <Skeleton className="h-14 w-64 rounded-2xl" />
          </div>
        </div>
      </div>
      <div className="border-t border-border/70 bg-muted/20 px-4 py-3 sm:px-6">
        <Skeleton className="h-9 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function SettingsContentSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-56 max-w-full" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-60 max-w-full" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-52" />
        </div>
      </div>
      <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    </div>
  );
}
