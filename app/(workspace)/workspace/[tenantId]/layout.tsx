import { Suspense } from "react";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ShellSkeleton } from "@/components/shared/page-skeletons";

export const instant = false;

async function TenantLayoutGuard({
  params,
  children,
}: {
  params: Promise<{ tenantId: string }>;
  children: React.ReactNode;
}) {
  const { tenantId } = await params;
  const [ctx, profileInfo] = await Promise.all([
    requirePageTenantMember(tenantId),
    getCurrentUserProfile(),
  ]);

  return (
    <WorkspaceShell
      tenant={ctx.tenant}
      role={ctx.role}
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
