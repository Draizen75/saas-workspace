import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { ListPageSkeleton } from "@/components/shared/page-skeletons";
import {
  MembersClient,
  type MemberItem,
} from "@/features/members/components/members-client";
import type { OrganizationRole } from "@/types/database";

async function MembersLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, user, role } =
    await requirePageTenantMember(tenantId);

  const { data } = await supabase
    .from("memberships")
    .select(
      `
      id,
      user_id,
      created_at,
      role:roles ( name ),
      profile:profiles ( email, full_name )
    `
    )
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });

  const members: MemberItem[] = (data ?? []).map((m) => {
    const roleObj = Array.isArray(m.role) ? m.role[0] : m.role;
    const profObj = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    return {
      id: m.id,
      userId: m.user_id,
      email: profObj?.email ?? "",
      fullName: profObj?.full_name ?? "",
      role: (roleObj?.name as OrganizationRole) ?? "member",
      createdAt: m.created_at,
    };
  });

  return (
    <MembersClient
      tenantId={tenantId}
      tenantStatus={tenant.status}
      currentUserId={user.id}
      currentRole={role}
      initialMembers={members}
    />
  );
}

export default function MembersPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense fallback={<ListPageSkeleton rows={4} />}>
      <MembersLoader params={params} />
    </Suspense>
  );
}
