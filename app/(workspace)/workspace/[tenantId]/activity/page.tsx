import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { getTenantPlan } from "@/lib/billing/plans";
import { ListContentSkeleton } from "@/components/shared/page-skeletons";
import { ActivityPageClient } from "@/features/activity/components/activity-page-client";
import type { ActivityFeedItem } from "@/features/activity/components/recent-activity-card";
import type { ActivityLog } from "@/types/database";

async function ActivityLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant } = await requirePageTenantMember(tenantId);
  const effectivePlan = getTenantPlan(tenant);
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 7);
  const sevenDaysAgo = cutoffDate.toISOString();

  let activityQuery = supabase
    .from("activity_logs")
    .select("*")
    .eq("tenant_id", tenantId);

  if (effectivePlan === "free") {
    activityQuery = activityQuery.gte("created_at", sevenDaysAgo);
  }

  const [{ data: activityRows }, { data: membershipRows }] = await Promise.all([
    activityQuery.order("created_at", { ascending: false }).limit(100),
    supabase
      .from("memberships")
      .select("user_id, profile:profiles(full_name, email)")
      .eq("tenant_id", tenantId),
  ]);

  const memberNames: Record<string, string> = {};
  for (const m of membershipRows ?? []) {
    const profile = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    memberNames[m.user_id] =
      profile?.full_name?.trim() || profile?.email || m.user_id.slice(0, 8);
  }

  const initialActivities: ActivityFeedItem[] = (
    (activityRows ?? []) as ActivityLog[]
  ).map((a) => ({
    ...a,
    actorName: a.actor_id
      ? memberNames[a.actor_id] ?? a.actor_id.slice(0, 8)
      : "System",
  }));

  return (
    <ActivityPageClient
      tenantId={tenantId}
      initialActivities={initialActivities}
      memberNames={memberNames}
      isFreeHistoryLimited={effectivePlan === "free"}
    />
  );
}

export default function ActivityPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Activity</h1>
        <p className="text-sm text-muted-foreground">
          Real-time audit trail of project and task operations across this workspace.
        </p>
      </div>
      <Suspense fallback={<ListContentSkeleton cards={3} rows={6} />}>
        <ActivityLoader params={params} />
      </Suspense>
    </div>
  );
}
