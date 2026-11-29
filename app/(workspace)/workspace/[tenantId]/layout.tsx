import { Suspense } from "react";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export const instant = false;

async function TenantLayoutGuard({
  params,
  children,
}: {
  params: Promise<{ tenantId: string }>;
  children: React.ReactNode;
}) {
  const { tenantId } = await params;
  const ctx = await requirePageTenantMember(tenantId);

  const profileInfo = await getCurrentUserProfile();

  return (
    <WorkspaceShell
      tenant={ctx.tenant}
      role={ctx.role}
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
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading workspace...
        </div>
      }
    >
      <TenantLayoutGuard params={params}>{children}</TenantLayoutGuard>
    </Suspense>
  );
}
