import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { getTenantPlan } from "@/lib/billing/plans";
import { ProjectsContentSkeleton } from "@/components/shared/page-skeletons";
import {
  ProjectsClient,
  type ProjectWithCounts,
} from "@/features/projects/components/projects-client";
import type { Project } from "@/types/database";

async function ProjectsLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, role } = await requirePageTenantMember(tenantId);

  const [{ data: projectRows }, { data: taskRows }] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("project_id, status")
      .eq("tenant_id", tenantId),
  ]);

  const counts = new Map<string, { total: number; done: number }>();
  for (const t of taskRows ?? []) {
    const cur = counts.get(t.project_id) ?? { total: 0, done: 0 };
    cur.total += 1;
    if (t.status === "done") cur.done += 1;
    counts.set(t.project_id, cur);
  }

  const projects: ProjectWithCounts[] = ((projectRows ?? []) as Project[]).map(
    (p) => {
      const c = counts.get(p.id) ?? { total: 0, done: 0 };
      return {
        ...p,
        totalTasks: c.total,
        doneTasks: c.done,
      };
    }
  );

  return (
    <ProjectsClient
      tenantId={tenantId}
      tenantStatus={tenant.status}
      plan={getTenantPlan(tenant)}
      role={role}
      initialProjects={projects}
    />
  );
}

export default function ProjectsPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Projects</h1>
        <p className="text-sm text-muted-foreground">
          Organize initiatives and track deliverables inside this workspace.
        </p>
      </div>
      <Suspense fallback={<ProjectsContentSkeleton />}>
        <ProjectsLoader params={params} />
      </Suspense>
    </div>
  );
}
