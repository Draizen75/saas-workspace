import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { TenantSettingsForm } from "@/features/tenants/components/tenant-settings-form";

async function SettingsLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { tenant, role } = await requirePageTenantMember(tenantId);
  return <TenantSettingsForm tenant={tenant} role={role} />;
}

export default function TenantSettingsPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">Loading settings...</div>
      }
    >
      <SettingsLoader params={params} />
    </Suspense>
  );
}
