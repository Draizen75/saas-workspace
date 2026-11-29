import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { PlatformTenantsClient } from "@/features/tenants/components/platform-tenants-client";
import type { Tenant } from "@/types/database";

export const instant = false;

async function PlatformLoader() {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    redirect("/workspace");
  }

  const { data } = await ctx.supabase
    .from("tenants")
    .select("id, name, slug, status, created_at, updated_at")
    .order("created_at", { ascending: false });

  return (
    <PlatformTenantsClient initialTenants={(data ?? []) as Tenant[]} />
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
