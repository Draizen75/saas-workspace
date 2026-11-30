import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, getCurrentUserProfile } from "@/lib/auth/session";
import { WorkspaceSelectorSkeleton } from "@/components/shared/page-skeletons";
import {
  TenantSelectorClient,
  type WorkspaceCardItem,
} from "@/features/tenants/components/tenant-selector-client";
import type { OrganizationRole, Tenant } from "@/types/database";

export const instant = false;

async function WorkspaceSelectorLoader() {
  const [auth, current] = await Promise.all([
    getAuthenticatedUser(),
    getCurrentUserProfile(),
  ]);
  if (!auth || !current) {
    redirect("/login");
  }

  const { supabase } = auth;

  const { data } = await supabase
    .from("memberships")
    .select(
      `
      role:roles ( name ),
      tenant:tenants (
        id,
        name,
        slug,
        status,
        plan,
        plan_started_at,
        plan_expires_at,
        plan_updated_at,
        created_at,
        updated_at
      )
    `
    )
    .eq("user_id", current.user.id)
    .order("created_at", { ascending: true });

  const baseTenants = (data ?? [])
    .map((row) => {
      const tenant = (Array.isArray(row.tenant)
        ? row.tenant[0]
        : row.tenant) as Tenant | null;
      const role = (Array.isArray(row.role)
        ? row.role[0]
        : row.role) as { name: OrganizationRole } | null;
      if (!tenant || !role) return null;
      return { ...tenant, role: role.name };
    })
    .filter((item): item is Tenant & { role: OrganizationRole } => item !== null);

  if (current.isSuperAdmin && baseTenants.length === 0) {
    redirect("/platform");
  }

  const tenantIds = baseTenants.map((t) => t.id);
  const memberCounts = new Map<string, number>();
  const projectCounts = new Map<string, number>();

  if (tenantIds.length > 0) {
    const [{ data: allMemberships }, { data: allProjects }] = await Promise.all([
      supabase.from("memberships").select("tenant_id").in("tenant_id", tenantIds),
      supabase.from("projects").select("tenant_id").in("tenant_id", tenantIds),
    ]);

    for (const m of allMemberships ?? []) {
      memberCounts.set(m.tenant_id, (memberCounts.get(m.tenant_id) ?? 0) + 1);
    }
    for (const p of allProjects ?? []) {
      projectCounts.set(p.tenant_id, (projectCounts.get(p.tenant_id) ?? 0) + 1);
    }
  }

  const tenants: WorkspaceCardItem[] = baseTenants.map((t) => ({
    ...t,
    memberCount: memberCounts.get(t.id) ?? 1,
    projectCount: projectCounts.get(t.id) ?? 0,
  }));

  return (
    <TenantSelectorClient
      initialTenants={tenants}
      userEmail={current.user.email ?? ""}
      fullName={current.profile?.full_name ?? ""}
      isSuperAdmin={current.isSuperAdmin}
    />
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSelectorSkeleton />}>
      <WorkspaceSelectorLoader />
    </Suspense>
  );
}
