import { Suspense } from "react";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { getPlatformBillingSettings } from "@/lib/billing/plans";
import { PlatformBillingSkeleton } from "@/components/shared/page-skeletons";
import {
  PlatformBillingClient,
  type PlatformPaymentRequestItem,
} from "@/features/tenants/components/platform-billing-client";

async function PlatformBillingLoader() {
  const { supabase } = await requireSuperAdmin();

  const [{ data }, billingSettings] = await Promise.all([
    supabase
      .from("payment_requests")
      .select(
        `
        *,
        tenant:tenants ( id, name, slug, plan )
      `
      )
      .order("created_at", { ascending: false })
      .limit(100),
    getPlatformBillingSettings(supabase),
  ]);

  const normalized: PlatformPaymentRequestItem[] = (data ?? []).map((row) => ({
    ...(row as PlatformPaymentRequestItem),
    tenant: Array.isArray(row.tenant) ? row.tenant[0] ?? null : row.tenant,
  }));

  return (
    <PlatformBillingClient
      initialRequests={normalized}
      initialSettings={billingSettings}
    />
  );
}

export default function PlatformBillingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Billing &amp; Payment Reviews
        </h1>
        <p className="text-sm text-muted-foreground">
          Review manual QR transfer submissions from organization admins and
          activate Pro subscriptions.
        </p>
      </div>
      <Suspense fallback={<PlatformBillingSkeleton />}>
        <PlatformBillingLoader />
      </Suspense>
    </div>
  );
}
