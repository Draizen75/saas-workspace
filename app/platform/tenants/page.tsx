import { Suspense } from "react";
import { loadPlatformData } from "@/features/tenants/lib/platform-data";
import { PlatformTenantsClient } from "@/features/tenants/components/platform-tenants-client";

export const instant = false;

async function PlatformTenantsLoader() {
  const { tenants } = await loadPlatformData();
  return <PlatformTenantsClient initialTenants={tenants} />;
}

export default function PlatformTenantsPage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">Loading tenants...</div>
      }
    >
      <PlatformTenantsLoader />
    </Suspense>
  );
}
