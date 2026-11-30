import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { getTenantQuotaStatus } from "@/lib/billing/quotas";
import { ProjectTasksSkeleton } from "@/components/shared/page-skeletons";
import {
  ProjectTasksClient,
  type MemberOption,
} from "@/features/tasks/components/project-tasks-client";
import type { Project, Task } from "@/types/database";

async function ProjectDetailsLoader({
  params,
}: {
  params: Promise<{ tenantId: string; projectId: string }>;
}) {
  const { tenantId, projectId } = await params;
  const { supabase, tenant, role, user } =
    await requirePageTenantMember(tenantId);

  const [{ data: project }, { data: tasks }, { data: memberships }, quotaStatus] =
    await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("id", projectId)
        .maybeSingle(),
      supabase
        .from("tasks")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
      supabase
        .from("memberships")
        .select("user_id, profile:profiles(full_name, email)")
        .eq("tenant_id", tenantId),
      getTenantQuotaStatus(supabase, tenant, projectId),
    ]);

  if (!project) {
    notFound();
  }

  const members: MemberOption[] = (memberships ?? []).map((m) => {
    const profile = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    const label =
      profile?.full_name?.trim() || profile?.email || m.user_id.slice(0, 8);
    return { userId: m.user_id, label };
  });

  return (
    <ProjectTasksClient
      tenantId={tenantId}
      tenantStatus={tenant.status}
      project={project as Project}
      role={role}
      currentUserId={user.id}
      initialTasks={(tasks ?? []) as Task[]}
      members={members}
      quotaStatus={quotaStatus}
    />
  );
}

export default function ProjectDetailsPage({
  params,
}: {
  params: Promise<{ tenantId: string; projectId: string }>;
}) {
  return (
    <Suspense fallback={<ProjectTasksSkeleton />}>
      <ProjectDetailsLoader params={params} />
    </Suspense>
  );
}
