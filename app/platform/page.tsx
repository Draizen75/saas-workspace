import { Suspense } from "react";
import Link from "next/link";
import { DashboardSkeleton } from "@/components/shared/page-skeletons";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Sparkles,
  Users,
} from "lucide-react";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { getTenantPlan } from "@/lib/billing/plans";
import { loadPlatformData } from "@/features/tenants/lib/platform-data";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils/format";

export const instant = false;

async function PlatformOverviewLoader() {
  const [{ tenants, users }, { supabase }] = await Promise.all([
    loadPlatformData(),
    requireSuperAdmin(),
  ]);

  const { data: pendingRows } = await supabase
    .from("payment_requests")
    .select(
      `
      id,
      reference_number,
      amount_label,
      created_at,
      tenant:tenants ( id, name, slug )
    `
    )
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(5);

  const pendingPayments = (pendingRows ?? []).map((row) => ({
    id: row.id as string,
    reference_number: row.reference_number as string,
    amount_label: row.amount_label as string,
    created_at: row.created_at as string,
    tenant: Array.isArray(row.tenant) ? row.tenant[0] : row.tenant,
  }));

  const activeCount = tenants.filter((t) => t.status === "active").length;
  const suspendedCount = tenants.filter((t) => t.status === "suspended").length;
  const proCount = tenants.filter((t) => getTenantPlan(t) === "pro").length;
  const recentTenants = tenants.slice(0, 5);
  const recentUsers = users.slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Platform Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor tenant health, Pro subscriptions, payment reviews, and global
          user registrations.
        </p>
      </div>

      {pendingPayments.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Clock className="size-4" />
              </div>
              <div>
                <CardTitle className="text-base">
                  {pendingPayments.length} Pending Pro Payment{" "}
                  {pendingPayments.length === 1 ? "Review" : "Reviews"}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Organization admins submitted QR transfers awaiting your
                  verification.
                </p>
              </div>
            </div>
            <Link href="/platform/billing" className="shrink-0">
              <Button size="sm" className="w-full gap-1.5 sm:w-auto">
                <CreditCard className="size-3.5" />
                Review Payments
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 pt-0">
            {pendingPayments.map((req) => (
              <div
                key={req.id}
                className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-medium text-foreground">
                    {req.tenant?.name ?? "Organization"}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    · {req.amount_label} · Ref:{" "}
                    <span className="font-mono text-foreground">
                      {req.reference_number}
                    </span>
                  </span>
                </div>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatRelativeTime(req.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Tenants"
          value={tenants.length}
          sub={`${proCount} Pro · ${tenants.length - proCount} Free`}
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
          label="Pending Billing"
          value={pendingPayments.length}
          sub={
            suspendedCount > 0
              ? `${suspendedCount} suspended orgs`
              : "QR upgrade queue"
          }
          icon={CreditCard}
          iconClassName={
            pendingPayments.length > 0 ? "text-amber-500" : undefined
          }
          href="/platform/billing"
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
                <Link
                  key={t.id}
                  href={`/platform/tenants/${t.id}`}
                  className="flex items-center justify-between gap-2 py-2.5 transition-colors hover:bg-muted/30 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      /{t.slug} · {t.memberCount}{" "}
                      {t.memberCount === 1 ? "member" : "members"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge
                      variant={
                        getTenantPlan(t) === "pro" ? "default" : "secondary"
                      }
                      className="gap-1"
                    >
                      {getTenantPlan(t) === "pro" && (
                        <Sparkles className="size-2.5" />
                      )}
                      {getTenantPlan(t) === "pro" ? "Pro" : "Free"}
                    </Badge>
                    <Badge
                      variant={
                        t.status === "active" ? "success" : "destructive"
                      }
                    >
                      {t.status}
                    </Badge>
                  </div>
                </Link>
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
