import { notFound, redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import type { OrganizationRole, Profile, Tenant } from "@/types/database";

export interface PlatformTenantItem extends Tenant {
  memberCount: number;
}

export interface PlatformUserItem {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  orgCount: number;
  isSuperAdmin: boolean;
}

export interface PlatformTenantMemberItem {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  role: OrganizationRole;
  createdAt: string;
}

export interface PlatformTenantMetrics {
  memberCount: number;
  projectCount: number;
  taskCount: number;
  messageCount: number;
}

export async function loadPlatformData() {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    redirect("/workspace");
  }

  const [
    { data: tenants },
    { data: memberships },
    { data: profiles },
    { data: platformRoles },
  ] = await Promise.all([
    ctx.supabase
      .from("tenants")
      .select("id, name, slug, status, plan, plan_started_at, plan_expires_at, plan_updated_at, created_at, updated_at")
      .order("created_at", { ascending: false }),
    ctx.supabase.from("memberships").select("tenant_id, user_id"),
    ctx.supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at, updated_at")
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("platform_roles")
      .select("user_id")
      .eq("role", "super_admin"),
  ]);

  const tenantCounts = new Map<string, number>();
  const userOrgCounts = new Map<string, number>();

  for (const m of memberships ?? []) {
    tenantCounts.set(m.tenant_id, (tenantCounts.get(m.tenant_id) ?? 0) + 1);
    userOrgCounts.set(m.user_id, (userOrgCounts.get(m.user_id) ?? 0) + 1);
  }

  const superAdminIds = new Set(
    (platformRoles ?? []).map((r) => r.user_id as string)
  );

  const enrichedTenants: PlatformTenantItem[] = ((tenants ?? []) as Tenant[]).map(
    (t) => ({
      ...t,
      memberCount: tenantCounts.get(t.id) ?? 0,
    })
  );

  const enrichedUsers: PlatformUserItem[] = ((profiles ?? []) as Profile[]).map(
    (p) => ({
      id: p.id,
      email: p.email ?? "",
      fullName: p.full_name,
      createdAt: p.created_at,
      orgCount: userOrgCounts.get(p.id) ?? 0,
      isSuperAdmin: superAdminIds.has(p.id),
    })
  );

  return {
    currentUserId: ctx.user.id,
    tenants: enrichedTenants,
    users: enrichedUsers,
  };
}

export async function loadPlatformTenantDetail(tenantId: string) {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    redirect("/workspace");
  }

  const [{ data: tenant }, { data: memberships }, { data: metricsRows }] =
    await Promise.all([
      ctx.supabase
        .from("tenants")
        .select("*")
        .eq("id", tenantId)
        .maybeSingle(),
      ctx.supabase
        .from("memberships")
        .select(
          `
          id,
          user_id,
          created_at,
          role:roles ( name ),
          profile:profiles ( email, full_name )
        `
        )
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: true }),
      ctx.supabase.rpc("platform_get_tenant_metrics", { p_tenant_id: tenantId }),
    ]);

  if (!tenant) {
    notFound();
  }

  const members: PlatformTenantMemberItem[] = (memberships ?? []).map((m) => {
    const roleObj = Array.isArray(m.role) ? m.role[0] : m.role;
    const profObj = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    return {
      id: m.id,
      userId: m.user_id,
      email: profObj?.email ?? "",
      fullName: profObj?.full_name ?? "",
      role: (roleObj?.name as OrganizationRole) ?? "member",
      createdAt: m.created_at,
    };
  });

  const rawMetrics = Array.isArray(metricsRows) ? metricsRows[0] : metricsRows;
  const metrics: PlatformTenantMetrics = {
    memberCount: Number(rawMetrics?.member_count ?? members.length),
    projectCount: Number(rawMetrics?.project_count ?? 0),
    taskCount: Number(rawMetrics?.task_count ?? 0),
    messageCount: Number(rawMetrics?.message_count ?? 0),
  };

  return {
    tenant: tenant as Tenant,
    members,
    metrics,
  };
}
