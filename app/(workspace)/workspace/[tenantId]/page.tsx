import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FolderKanban,
  MessageSquare,
  Settings,
  UserPlus,
  Users,
} from "lucide-react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { StatCard } from "@/components/shared/stat-card";
import { OverviewContentSkeleton } from "@/components/shared/page-skeletons";
import {
  RecentActivityCard,
  type ActivityFeedItem,
} from "@/features/activity/components/recent-activity-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ActivityLog, Project, Task } from "@/types/database";

async function DashboardContent({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, role, user } =
    await requirePageTenantMember(tenantId);

  const [
    { count: projectCount },
    { count: taskCount },
    { count: openTaskCount },
    { count: doneTaskCount },
    { count: memberCount },
    { data: recentProjects },
    { data: myTasks },
    { data: activityRows },
    { data: membershipRows },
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
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("status", "done"),
    supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("projects")
      .select("id, name, status")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("tasks")
      .select("id, project_id, title, status, priority")
      .eq("tenant_id", tenantId)
      .eq("assigned_to", user.id)
      .neq("status", "done")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("memberships")
      .select("user_id, profile:profiles(full_name, email)")
      .eq("tenant_id", tenantId),
  ]);

  const memberNames: Record<string, string> = {};
  for (const m of membershipRows ?? []) {
    const profile = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    memberNames[m.user_id] =
      profile?.full_name?.trim() || profile?.email || m.user_id.slice(0, 8);
  }

  const initialActivities: ActivityFeedItem[] = (
    (activityRows ?? []) as ActivityLog[]
  ).map((a) => ({
    ...a,
    actorName: a.actor_id
      ? memberNames[a.actor_id] ?? a.actor_id.slice(0, 8)
      : "System",
  }));

  const totalTasks = taskCount ?? 0;
  const completedTasks = doneTaskCount ?? 0;
  const completionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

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
      sub: `${totalTasks} total`,
      href: `/workspace/${tenantId}/projects`,
      icon: CheckSquare,
    },
    {
      label: "Completed",
      value: completedTasks,
      sub: `${completionPct}% done`,
      href: `/workspace/${tenantId}/projects`,
      icon: CheckCircle2,
      iconClassName: "text-emerald-600",
    },
    {
      label: "Members",
      value: memberCount ?? 0,
      href: `/workspace/${tenantId}/members`,
      icon: Users,
    },
  ];

  const projectsList = (recentProjects ?? []) as Pick<
    Project,
    "id" | "name" | "status"
  >[];
  const assignedTasks = (myTasks ?? []) as Pick<
    Task,
    "id" | "project_id" | "title" | "status" | "priority"
  >[];

  return (
    <div className="space-y-6">
      {role === "admin" && tenant.status === "active" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{tenant.name}</span>
            <Badge variant="default">{role}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/workspace/${tenantId}/projects`}>
              <Button size="sm" variant="outline" className="gap-1.5">
                <FolderKanban className="size-3.5" />
                Manage Projects
              </Button>
            </Link>
            <Link href={`/workspace/${tenantId}/members`}>
              <Button size="sm" className="gap-1.5">
                <UserPlus className="size-3.5" />
                Invite Member
              </Button>
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            sub={stat.sub}
            icon={stat.icon}
            iconClassName={stat.iconClassName}
            href={stat.href}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <CheckSquare className="size-4" />
                My Open Tasks
              </span>
              <Badge variant="outline" className="tabular-nums">
                {assignedTasks.length}
              </Badge>
            </CardTitle>
            <CardDescription>
              Tasks currently assigned to you across this organization.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {assignedTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No open tasks assigned to you right now.
              </p>
            ) : (
              <div className="divide-y divide-border/70">
                {assignedTasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/workspace/${tenantId}/projects/${task.project_id}`}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 hover:underline"
                  >
                    <span className="truncate text-sm font-medium">
                      {task.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant={
                          task.priority === "high"
                            ? "destructive"
                            : task.priority === "medium"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {task.priority}
                      </Badge>
                      <Badge variant="outline">
                        {task.status === "in_progress" ? "In Progress" : "To Do"}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FolderKanban className="size-4" />
                Recent Projects
              </span>
              <Link
                href={`/workspace/${tenantId}/projects`}
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                View all
              </Link>
            </CardTitle>
            <CardDescription>
              Jump directly into a project&apos;s task board.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {projectsList.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No projects created yet.
              </p>
            ) : (
              <div className="divide-y divide-border/70">
                {projectsList.map((proj) => (
                  <Link
                    key={proj.id}
                    href={`/workspace/${tenantId}/projects/${proj.id}`}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 hover:underline"
                  >
                    <span className="truncate text-sm font-medium">
                      {proj.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant={
                          proj.status === "active" ? "success" : "secondary"
                        }
                      >
                        {proj.status}
                      </Badge>
                      <ArrowRight className="size-3.5 text-muted-foreground" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <RecentActivityCard
        tenantId={tenantId}
        initialActivities={initialActivities}
        memberNames={memberNames}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="size-4" />
            Organization Channel
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            Collaborate with your team in the tenant-isolated #general channel.
          </p>
          <div className="flex items-center gap-2">
            {role === "admin" && (
              <Link href={`/workspace/${tenantId}/settings`}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Settings className="size-3.5" />
                  Org Settings
                </Button>
              </Link>
            )}
            <Link href={`/workspace/${tenantId}/conversations`}>
              <Button size="sm">Open #general</Button>
            </Link>
          </div>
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Workspace health, active tasks, and recent projects.
        </p>
      </div>
      <Suspense fallback={<OverviewContentSkeleton cards={4} />}>
        <DashboardContent params={params} />
      </Suspense>
    </div>
  );
}
