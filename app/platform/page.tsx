import { Suspense } from "react";
import Link from "next/link";
import { DashboardSkeleton } from "@/components/shared/page-skeletons";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  PauseCircle,
  Users,
} from "lucide-react";
import { loadPlatformData } from "@/features/tenants/lib/platform-data";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

async function PlatformOverviewLoader() {
  const { tenants, users } = await loadPlatformData();

  const activeCount = tenants.filter((t) => t.status === "active").length;
  const suspendedCount = tenants.filter((t) => t.status === "suspended").length;
  const recentTenants = tenants.slice(0, 5);
  const recentUsers = users.slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Platform Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor tenant health, active organizations, and global user registrations.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Tenants"
          value={tenants.length}
          icon={Building2}
          href="/platform/tenants"
        />
        <StatCard
          label="Active"
          value={activeCount}
          icon={CheckCircle2}
          iconClassName="text-emerald-600"
          href="/platform/tenants"
        />
        <StatCard
          label="Suspended"
          value={suspendedCount}
          icon={PauseCircle}
          iconClassName="text-destructive"
          href="/platform/tenants"
        />
        <StatCard
          label="Global Users"
          value={users.length}
          icon={Users}
          href="/platform/users"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Tenants</CardTitle>
            <Link
              href="/platform/tenants"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Manage all <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y">
            {recentTenants.length === 0 ? (
              <p className="text-sm text-muted-foreground">No tenants yet.</p>
            ) : (
              recentTenants.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      /{t.slug}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline">
                      {t.memberCount} {t.memberCount === 1 ? "member" : "members"}
                    </Badge>
                    <Badge
                      variant={
                        t.status === "active" ? "success" : "destructive"
                      }
                    >
                      {t.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Users</CardTitle>
            <Link
              href="/platform/users"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              View all <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y">
            {recentUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No users yet.</p>
            ) : (
              recentUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {u.fullName || u.email || u.id}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {u.email}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {u.orgCount} {u.orgCount === 1 ? "org" : "orgs"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function PlatformOverviewPage() {
  return (
    <Suspense fallback={<DashboardSkeleton cards={4} />}>
      <PlatformOverviewLoader />
    </Suspense>
  );
}
