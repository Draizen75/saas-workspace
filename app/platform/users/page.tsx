import { Suspense } from "react";
import { loadPlatformData } from "@/features/tenants/lib/platform-data";
import { PlatformUsersClient } from "@/features/tenants/components/platform-users-client";

export const instant = false;

async function PlatformUsersLoader() {
  const { users, currentUserId } = await loadPlatformData();
  return (
    <PlatformUsersClient
      initialUsers={users}
      currentUserId={currentUserId}
    />
  );
}

export default function PlatformUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">Loading users...</div>
      }
    >
      <PlatformUsersLoader />
    </Suspense>
  );
}
