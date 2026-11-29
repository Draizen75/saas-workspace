import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { ListContentSkeleton } from "@/components/shared/page-skeletons";
import { NotificationsClient } from "@/features/notifications/components/notifications-client";
import type { AppNotification } from "@/types/database";

async function NotificationsLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, user } = await requirePageTenantMember(tenantId);

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <NotificationsClient
      tenantId={tenantId}
      userId={user.id}
      initialNotifications={(data ?? []) as AppNotification[]}
    />
  );
}

export default function NotificationsPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Notifications
        </h1>
        <p className="text-sm text-muted-foreground">
          Targeted updates on your assigned tasks, projects, and workspace access.
        </p>
      </div>
      <Suspense fallback={<ListContentSkeleton cards={3} rows={5} />}>
        <NotificationsLoader params={params} />
      </Suspense>
    </div>
  );
}
