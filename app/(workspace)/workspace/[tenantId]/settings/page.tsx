import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { SettingsContentSkeleton } from "@/components/shared/page-skeletons";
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Organization Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your workspace name, unique handle, and review tenant metadata.
        </p>
      </div>
      <Suspense fallback={<SettingsContentSkeleton />}>
        <SettingsLoader params={params} />
      </Suspense>
    </div>
  );
}
