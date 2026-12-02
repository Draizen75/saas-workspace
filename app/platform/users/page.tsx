import { Suspense } from "react";
import { loadPlatformData } from "@/features/tenants/lib/platform-data";
import { PlatformUsersClient } from "@/features/tenants/components/platform-users-client";
import { PlatformUsersSkeleton } from "@/components/shared/page-skeletons";

export const instant = false;

async function PlatformUsersLoader() {
  const { users, tenants, currentUserId } = await loadPlatformData();
  return (
    <PlatformUsersClient
      initialUsers={users}
      tenants={tenants}
      currentUserId={currentUserId}
    />
  );
}

export default function PlatformUsersPage() {
  return (
    <Suspense fallback={<PlatformUsersSkeleton rows={5} />}>
      <PlatformUsersLoader />
    </Suspense>
  );
}
