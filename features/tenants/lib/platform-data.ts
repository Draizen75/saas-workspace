import { notFound, redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import type {
  OrganizationRole,
  Profile,
  Project,
  Task,
  Tenant,
  TenantStatus,
} from "@/types/database";

export interface PlatformTenantItem extends Tenant {
  memberCount: number;
}

export interface PlatformUserMembershipItem {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  tenantStatus: TenantStatus;
  role: OrganizationRole;
}

export interface PlatformUserItem {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  orgCount: number;
  isSuperAdmin: boolean;
  memberships: PlatformUserMembershipItem[];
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

export interface PlatformAvailableUserItem {
  id: string;
  email: string;
  fullName: string;
}

export interface PlatformAuditLogItem {
  id: string;
  actor_id: string | null;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_label: string;
  metadata: Record<string, unknown>;
  created_at: string;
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
    ctx.supabase
      .from("memberships")
      .select("tenant_id, user_id, role:roles ( name )"),
    ctx.supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at, updated_at")
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("platform_roles")
      .select("user_id")
      .eq("role", "super_admin"),
  ]);

  const tenantList = (tenants ?? []) as Tenant[];
  const tenantById = new Map<string, Tenant>();
  for (const t of tenantList) {
    tenantById.set(t.id, t);
  }

  const tenantCounts = new Map<string, number>();
  const userMemberships = new Map<string, PlatformUserMembershipItem[]>();

  for (const m of memberships ?? []) {
    tenantCounts.set(m.tenant_id, (tenantCounts.get(m.tenant_id) ?? 0) + 1);
    const tenantRow = tenantById.get(m.tenant_id);
    if (tenantRow) {
      const roleObj = Array.isArray(m.role) ? m.role[0] : m.role;
      const list = userMemberships.get(m.user_id) ?? [];
      list.push({
        tenantId: tenantRow.id,
        tenantName: tenantRow.name,
        tenantSlug: tenantRow.slug,
        tenantStatus: tenantRow.status,
        role: (roleObj?.name as OrganizationRole) ?? "member",
      });
      userMemberships.set(m.user_id, list);
    }
  }

  const superAdminIds = new Set(
    (platformRoles ?? []).map((r) => r.user_id as string)
  );

  const enrichedTenants: PlatformTenantItem[] = tenantList.map((t) => ({
    ...t,
    memberCount: tenantCounts.get(t.id) ?? 0,
  }));

  const enrichedUsers: PlatformUserItem[] = ((profiles ?? []) as Profile[]).map(
    (p) => {
      const userOrgs = userMemberships.get(p.id) ?? [];
      return {
        id: p.id,
        email: p.email ?? "",
        fullName: p.full_name,
        createdAt: p.created_at,
        orgCount: userOrgs.length,
        isSuperAdmin: superAdminIds.has(p.id),
        memberships: userOrgs,
      };
    }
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

  const [
    { data: tenant },
    { data: memberships },
    { data: metricsRows },
    { data: projects },
    { data: tasks },
    { data: allProfiles },
    { data: platformRoles },
  ] = await Promise.all([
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
    ctx.supabase
      .from("projects")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),
    ctx.supabase
      .from("tasks")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(200),
    ctx.supabase
      .from("profiles")
      .select("id, email, full_name")
      .order("full_name", { ascending: true }),
    ctx.supabase
      .from("platform_roles")
      .select("user_id")
      .eq("role", "super_admin"),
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

  const memberUserIds = new Set(members.map((m) => m.userId));
  const superAdminIds = new Set(
    (platformRoles ?? []).map((r) => r.user_id as string)
  );
  const availableUsers: PlatformAvailableUserItem[] = (
    (allProfiles ?? []) as Array<{
      id: string;
      email: string | null;
      full_name: string;
    }>
  )
    .filter((p) => !memberUserIds.has(p.id) && !superAdminIds.has(p.id))
    .map((p) => ({
      id: p.id,
      email: p.email ?? "",
      fullName: p.full_name,
    }));

  return {
    tenant: tenant as Tenant,
    members,
    availableUsers,
    metrics,
    projects: (projects ?? []) as Project[],
    tasks: (tasks ?? []) as Task[],
  };
}

export async function loadPlatformAuditLogs() {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    redirect("/workspace");
  }

  const { data, error } = await ctx.supabase
    .from("platform_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return { logs: [] as PlatformAuditLogItem[] };
  }

  return {
    logs: (data ?? []) as PlatformAuditLogItem[],
  };
}
