import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { getPlatformBillingSettings } from "@/lib/billing/plans";
import { SettingsContentSkeleton } from "@/components/shared/page-skeletons";
import { TenantSettingsForm } from "@/features/tenants/components/tenant-settings-form";
import type { PaymentRequest } from "@/types/database";

async function SettingsLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, role } = await requirePageTenantMember(tenantId);

  const [
    { count: memberCount },
    { count: projectCount },
    paymentRes,
    billingSettings,
  ] = await Promise.all([
    supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId),
    role === "admin"
      ? supabase
          .from("payment_requests")
          .select("*")
          .eq("tenant_id", tenantId)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] as PaymentRequest[] }),
    getPlatformBillingSettings(supabase),
  ]);

  return (
    <TenantSettingsForm
      tenant={tenant}
      role={role}
      memberCount={memberCount ?? 0}
      projectCount={projectCount ?? 0}
      initialPaymentRequests={(paymentRes.data ?? []) as PaymentRequest[]}
      billingSettings={billingSettings}
    />
  );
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
