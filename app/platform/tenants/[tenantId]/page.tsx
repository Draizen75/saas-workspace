import { Suspense } from "react";
import { loadPlatformTenantDetail } from "@/features/tenants/lib/platform-data";
import { PlatformTenantDetailClient } from "@/features/tenants/components/platform-tenant-detail-client";

export const instant = false;

async function TenantDetailLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { tenant, members, metrics } = await loadPlatformTenantDetail(tenantId);

  return (
    <PlatformTenantDetailClient
      initialTenant={tenant}
      members={members}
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
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">
          Loading tenant details...
        </div>
      }
    >
      <TenantDetailLoader params={params} />
    </Suspense>
  );
}
