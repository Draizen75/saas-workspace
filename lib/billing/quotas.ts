import type { SupabaseClient } from "@supabase/supabase-js";
import { ForbiddenError } from "@/lib/errors/app-error";
import { getTenantPlan, PLAN_CONFIG } from "@/lib/billing/plans";
import type { Tenant } from "@/types/database";

type TenantPlanRef = Pick<Tenant, "id" | "plan" | "plan_expires_at">;

export interface TenantQuotaStatus {
  plan: "free" | "pro";
  memberCount: number;
  activeProjectCount: number;
  taskCount: number;
  maxMembers: number | null;
  maxProjects: number | null;
  maxTasksPerProject: number | null;
  isOverMembers: boolean;
  isOverProjects: boolean;
  isOverTasks: boolean;
  isWorkspaceOverLimit: boolean;
}

export async function getTenantQuotaStatus(
  supabase: SupabaseClient,
  tenant: TenantPlanRef,
  projectId?: string
): Promise<TenantQuotaStatus> {
  const plan = getTenantPlan(tenant);
  const limits = PLAN_CONFIG[plan];

  const [membersRes, projectsRes, tasksRes] = await Promise.all([
    supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenant.id),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenant.id)
      .eq("status", "active"),
    projectId
      ? supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenant.id)
          .eq("project_id", projectId)
      : Promise.resolve({ count: 0, error: null }),
  ]);

  if (membersRes.error) throw membersRes.error;
  if (projectsRes.error) throw projectsRes.error;
  if (tasksRes.error) throw tasksRes.error;

  const memberCount = membersRes.count ?? 0;
  const activeProjectCount = projectsRes.count ?? 0;
  const taskCount = tasksRes.count ?? 0;

  const isOverMembers =
    limits.maxMembers !== null && memberCount > limits.maxMembers;
  const isOverProjects =
    limits.maxProjects !== null && activeProjectCount > limits.maxProjects;
  const isOverTasks =
    limits.maxTasksPerProject !== null && taskCount > limits.maxTasksPerProject;

  return {
    plan,
    memberCount,
    activeProjectCount,
    taskCount,
    maxMembers: limits.maxMembers,
    maxProjects: limits.maxProjects,
    maxTasksPerProject: limits.maxTasksPerProject,
    isOverMembers,
    isOverProjects,
    isOverTasks,
    isWorkspaceOverLimit: isOverMembers || isOverProjects || isOverTasks,
  };
}

export async function assertCanAddMember(
  supabase: SupabaseClient,
  tenant: TenantPlanRef
) {
  const plan = getTenantPlan(tenant);
  const limit = PLAN_CONFIG[plan].maxMembers;
  if (limit === null) return;

  const { count, error } = await supabase
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenant.id);

  if (error) throw error;
  if ((count ?? 0) >= limit) {
    throw new ForbiddenError(
      `Free plan is limited to ${limit} members. Remove excess members or upgrade to Pro in Settings.`
    );
  }
}

export async function assertCanCreateProject(
  supabase: SupabaseClient,
  tenant: TenantPlanRef
) {
  const plan = getTenantPlan(tenant);
  const limit = PLAN_CONFIG[plan].maxProjects;
  if (limit === null) return;

  const { count, error } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenant.id)
    .eq("status", "active");

  if (error) throw error;
  if ((count ?? 0) >= limit) {
    throw new ForbiddenError(
      `Free plan is limited to ${limit} active projects. Archive unused projects or upgrade to Pro in Settings.`
    );
  }
}

export async function assertCanCreateTask(
  supabase: SupabaseClient,
  tenant: TenantPlanRef,
  projectId: string
) {
  const status = await getTenantQuotaStatus(supabase, tenant, projectId);
  if (status.plan === "pro") return;

  if (status.isOverMembers) {
    throw new ForbiddenError(
      `This workspace has ${status.memberCount} members (Free limit: ${status.maxMembers}). Remove excess members or upgrade to Pro to create tasks.`
    );
  }
  if (status.isOverProjects) {
    throw new ForbiddenError(
      `This workspace has ${status.activeProjectCount} active projects (Free limit: ${status.maxProjects}). Archive excess projects or upgrade to Pro to create tasks.`
    );
  }
  if (
    status.maxTasksPerProject !== null &&
    status.taskCount >= status.maxTasksPerProject
  ) {
    throw new ForbiddenError(
      `Free plan is limited to ${status.maxTasksPerProject} tasks per project. Delete excess tasks or upgrade to Pro in Settings.`
    );
  }
}

export async function assertCanMutateTask(
  supabase: SupabaseClient,
  tenant: TenantPlanRef,
  projectId: string
) {
  const status = await getTenantQuotaStatus(supabase, tenant, projectId);
  if (status.plan === "pro") return;

  if (status.isOverMembers) {
    throw new ForbiddenError(
      `Read-only: ${status.memberCount} members exceed the Free limit of ${status.maxMembers}. Remove excess members or upgrade to Pro.`
    );
  }
  if (status.isOverProjects) {
    throw new ForbiddenError(
      `Read-only: ${status.activeProjectCount} active projects exceed the Free limit of ${status.maxProjects}. Archive excess projects or upgrade to Pro.`
    );
  }
  if (status.isOverTasks) {
    throw new ForbiddenError(
      `Read-only: ${status.taskCount} tasks exceed the Free limit of ${status.maxTasksPerProject}. Delete excess tasks or upgrade to Pro.`
    );
  }
}
