import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth/session";
import {
  ProfileForm,
  type ProfileMembershipItem,
} from "@/features/authentication/components/profile-form";
import { FormPageSkeleton } from "@/components/shared/page-skeletons";
import type { OrganizationRole, TenantStatus } from "@/types/database";

export const instant = false;

async function ProfileLoader() {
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
      tenant:tenants ( id, name, slug, status )
    `
    )
    .eq("user_id", current.user.id)
    .order("created_at", { ascending: true });

  const memberships: ProfileMembershipItem[] = (data ?? [])
    .map((row) => {
      const tenant = Array.isArray(row.tenant) ? row.tenant[0] : row.tenant;
      const role = Array.isArray(row.role) ? row.role[0] : row.role;
      if (!tenant || !role) return null;
      return {
        tenantId: tenant.id as string,
        tenantName: tenant.name as string,
        tenantSlug: tenant.slug as string,
        tenantStatus: tenant.status as TenantStatus,
        role: role.name as OrganizationRole,
      };
    })
    .filter((item): item is ProfileMembershipItem => item !== null);

  return (
    <ProfileForm
      userId={current.user.id}
      email={current.user.email ?? ""}
      initialFullName={current.profile?.full_name ?? ""}
      createdAt={current.profile?.created_at ?? current.user.created_at}
      isSuperAdmin={current.isSuperAdmin}
      memberships={memberships}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <FormPageSkeleton />
        </div>
      }
    >
      <ProfileLoader />
    </Suspense>
  );
}
