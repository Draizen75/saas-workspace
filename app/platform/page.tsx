import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import {
  PlatformTenantsClient,
  type PlatformTenantItem,
  type PlatformUserItem,
} from "@/features/tenants/components/platform-tenants-client";
import type { Profile, Tenant } from "@/types/database";

export const instant = false;

async function PlatformLoader() {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    redirect("/workspace");
  }

  const [{ data: tenants }, { data: memberships }, { data: profiles }] =
    await Promise.all([
      ctx.supabase
        .from("tenants")
        .select("id, name, slug, status, created_at, updated_at")
        .order("created_at", { ascending: false }),
      ctx.supabase.from("memberships").select("tenant_id, user_id"),
      ctx.supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url, created_at, updated_at")
        .order("created_at", { ascending: false }),
    ]);

  const tenantCounts = new Map<string, number>();
  const userOrgCounts = new Map<string, number>();

  for (const m of memberships ?? []) {
    tenantCounts.set(m.tenant_id, (tenantCounts.get(m.tenant_id) ?? 0) + 1);
    userOrgCounts.set(m.user_id, (userOrgCounts.get(m.user_id) ?? 0) + 1);
  }

  const enrichedTenants: PlatformTenantItem[] = ((tenants ?? []) as Tenant[]).map(
    (t) => ({
      ...t,
      memberCount: tenantCounts.get(t.id) ?? 0,
    })
  );

  const enrichedUsers: PlatformUserItem[] = ((profiles ?? []) as Profile[]).map(
    (p) => ({
      id: p.id,
      email: p.email ?? "",
      fullName: p.full_name,
      createdAt: p.created_at,
      orgCount: userOrgCounts.get(p.id) ?? 0,
    })
  );

  return (
    <PlatformTenantsClient
      initialTenants={enrichedTenants}
      initialUsers={enrichedUsers}
    />
  );
}

export default function PlatformPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading platform console...
        </div>
      }
    >
      <PlatformLoader />
    </Suspense>
  );
}
