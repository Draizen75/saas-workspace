import { Suspense } from "react";
import Link from "next/link";
import { CheckSquare, FolderKanban, MessageSquare, Users } from "lucide-react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function DashboardContent({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, role } = await requirePageTenantMember(tenantId);

  const [
    { count: projectCount },
    { count: taskCount },
    { count: openTaskCount },
    { count: memberCount },
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .neq("status", "done"),
    supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
  ]);

  const stats = [
    {
      label: "Projects",
      value: projectCount ?? 0,
      href: `/workspace/${tenantId}/projects`,
      icon: FolderKanban,
    },
    {
      label: "Open Tasks",
      value: openTaskCount ?? 0,
      sub: `${taskCount ?? 0} total`,
      href: `/workspace/${tenantId}/projects`,
      icon: CheckSquare,
    },
    {
      label: "Members",
      value: memberCount ?? 0,
      href: `/workspace/${tenantId}/members`,
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tenant.name}</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{role}</span>
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href}>
              <Card className="transition-colors hover:border-foreground/30">
                <CardHeader className="flex flex-row items-center justify-between pb-1">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <Icon className="size-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-semibold">{stat.value}</div>
                  {stat.sub && (
                    <p className="text-xs text-muted-foreground">{stat.sub}</p>
                  )}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="size-4" />
            Organization Channel
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            Collaborate with your team in the tenant-isolated #general channel.
          </p>
          <Link
            href={`/workspace/${tenantId}/conversations`}
            className="shrink-0 text-sm font-medium underline underline-offset-4"
          >
            Open #general
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function TenantDashboardPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent params={params} />
    </Suspense>
  );
}
