import type { SupabaseClient } from "@supabase/supabase-js";
import { ForbiddenError } from "@/lib/errors/app-error";
import { getTenantPlan, PLAN_CONFIG } from "@/lib/billing/plans";
import type { Tenant } from "@/types/database";

export async function assertCanAddMember(
  supabase: SupabaseClient,
  tenant: Pick<Tenant, "id" | "plan" | "plan_expires_at">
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
      `Free plan is limited to ${limit} members. Upgrade to Pro in Settings → Billing.`
    );
  }
}

export async function assertCanCreateProject(
  supabase: SupabaseClient,
  tenant: Pick<Tenant, "id" | "plan" | "plan_expires_at">
) {
  const plan = getTenantPlan(tenant);
  const limit = PLAN_CONFIG[plan].maxProjects;
  if (limit === null) return;

  const { count, error } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenant.id);

  if (error) throw error;
  if ((count ?? 0) >= limit) {
    throw new ForbiddenError(
      `Free plan is limited to ${limit} projects. Upgrade to Pro in Settings → Billing.`
    );
  }
}

export async function assertCanCreateTask(
  supabase: SupabaseClient,
  tenant: Pick<Tenant, "id" | "plan" | "plan_expires_at">,
  projectId: string
) {
  const plan = getTenantPlan(tenant);
  const limit = PLAN_CONFIG[plan].maxTasksPerProject;
  if (limit === null) return;

  const { count, error } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenant.id)
    .eq("project_id", projectId);

  if (error) throw error;
  if ((count ?? 0) >= limit) {
    throw new ForbiddenError(
      `Free plan is limited to ${limit} tasks per project. Upgrade to Pro in Settings → Billing.`
    );
  }
}
