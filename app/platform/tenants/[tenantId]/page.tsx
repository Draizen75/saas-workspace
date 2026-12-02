import { Suspense } from "react";
import { loadPlatformTenantDetail } from "@/features/tenants/lib/platform-data";
import { PlatformTenantDetailClient } from "@/features/tenants/components/platform-tenant-detail-client";
import { PlatformTenantDetailSkeleton } from "@/components/shared/page-skeletons";

export const instant = false;

async function TenantDetailLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { tenant, members, availableUsers, metrics, projects, tasks } =
    await loadPlatformTenantDetail(tenantId);

  return (
    <PlatformTenantDetailClient
      initialTenant={tenant}
      initialMembers={members}
      initialAvailableUsers={availableUsers}
      initialProjects={projects}
      initialTasks={tasks}
      metrics={metrics}
    />
  );
}

export default function PlatformTenantDetailPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense fallback={<PlatformTenantDetailSkeleton />}>
      <TenantDetailLoader params={params} />
    </Suspense>
  );
}
