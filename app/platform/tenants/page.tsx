import { Suspense } from "react";
import { loadPlatformData } from "@/features/tenants/lib/platform-data";
import { PlatformTenantsClient } from "@/features/tenants/components/platform-tenants-client";
import { PlatformListSkeleton } from "@/components/shared/page-skeletons";

export const instant = false;

async function PlatformTenantsLoader() {
  const { tenants } = await loadPlatformData();
  return <PlatformTenantsClient initialTenants={tenants} />;
}

export default function PlatformTenantsPage() {
  return (
    <Suspense fallback={<PlatformListSkeleton rows={5} />}>
      <PlatformTenantsLoader />
    </Suspense>
  );
}
