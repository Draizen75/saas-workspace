import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser, getCurrentUserProfile } from "@/lib/auth/session";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import {
  WorkspaceShell,
  type WorkspaceSwitcherItem,
} from "@/components/layout/workspace-shell";
import { ShellSkeleton } from "@/components/shared/page-skeletons";
import type { OrganizationRole, TenantStatus } from "@/types/database";

export const instant = false;

async function TenantLayoutGuard({
  params,
  children,
}: {
  params: Promise<{ tenantId: string }>;
  children: React.ReactNode;
}) {
  const [{ tenantId }, auth] = await Promise.all([params, getAuthenticatedUser()]);
  if (!auth) {
    redirect("/login");
  }

  const [ctx, profileInfo, { data: membershipRows }] = await Promise.all([
    requirePageTenantMember(tenantId),
    getCurrentUserProfile(),
    auth.supabase
      .from("memberships")
      .select(
        `
        role:roles ( name ),
        tenant:tenants ( id, name, slug, status )
      `
      )
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: true }),
  ]);

  const workspaces: WorkspaceSwitcherItem[] = (membershipRows ?? [])
    .map((row) => {
      const tenant = Array.isArray(row.tenant) ? row.tenant[0] : row.tenant;
      const role = Array.isArray(row.role) ? row.role[0] : row.role;
      if (!tenant || !role) return null;
      return {
        id: tenant.id as string,
        name: tenant.name as string,
        slug: tenant.slug as string,
        status: tenant.status as TenantStatus,
        role: role.name as OrganizationRole,
      };
    })
    .filter((item): item is WorkspaceSwitcherItem => item !== null);

  return (
    <WorkspaceShell
      tenant={ctx.tenant}
      role={ctx.role}
      workspaces={workspaces}
      userId={ctx.user.id}
      userEmail={ctx.user.email ?? ""}
      isSuperAdmin={profileInfo?.isSuperAdmin ?? false}
    >
      {children}
    </WorkspaceShell>
  );
}

export default function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <TenantLayoutGuard params={params}>{children}</TenantLayoutGuard>
    </Suspense>
  );
}
