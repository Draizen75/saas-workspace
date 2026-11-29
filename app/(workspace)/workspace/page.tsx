import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { TenantSelectorClient } from "@/features/tenants/components/tenant-selector-client";
import type { OrganizationRole, Tenant } from "@/types/database";

export const instant = false;

async function WorkspaceSelectorLoader() {
  const current = await getCurrentUserProfile();
  if (!current) {
    redirect("/login");
  }

  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();

  const { data } = await supabase
    .from("memberships")
    .select(
      `
      role:roles ( name ),
      tenant:tenants (
        id,
        name,
        slug,
        status,
        created_at,
        updated_at
      )
    `
    )
    .eq("user_id", current.user.id)
    .order("created_at", { ascending: true });

  const tenants = (data ?? [])
    .map((row) => {
      const tenant = (Array.isArray(row.tenant)
        ? row.tenant[0]
        : row.tenant) as Tenant | null;
      const role = (Array.isArray(row.role)
        ? row.role[0]
        : row.role) as { name: OrganizationRole } | null;
      if (!tenant || !role) return null;
      return { ...tenant, role: role.name };
    })
    .filter((item): item is Tenant & { role: OrganizationRole } => item !== null);

  if (current.isSuperAdmin && tenants.length === 0) {
    redirect("/platform");
  }

  return (
    <TenantSelectorClient
      initialTenants={tenants}
      userEmail={current.user.email ?? ""}
      isSuperAdmin={current.isSuperAdmin}
    />
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading workspaces...
        </div>
      }
    >
      <WorkspaceSelectorLoader />
    </Suspense>
  );
}
