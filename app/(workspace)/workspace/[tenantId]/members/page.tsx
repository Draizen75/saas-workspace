import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { getTenantPlan } from "@/lib/billing/plans";
import { ListContentSkeleton } from "@/components/shared/page-skeletons";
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

  let initialInvitations: {
    id: string;
    email: string;
    role_name: "admin" | "member";
    expires_at: string;
    accepted_at: string | null;
    revoked_at: string | null;
    created_at: string;
  }[] = [];

  if (role === "admin") {
    const { data: inviteRows } = await supabase
      .from("tenant_invitations")
      .select(
        "id, email, role_name, expires_at, accepted_at, revoked_at, created_at"
      )
      .eq("tenant_id", tenantId)
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(50);

    if (inviteRows) {
      initialInvitations = inviteRows as typeof initialInvitations;
    }
  }

  return (
    <MembersClient
      tenantId={tenantId}
      tenantStatus={tenant.status}
      plan={getTenantPlan(tenant)}
      currentUserId={user.id}
      currentRole={role}
      initialMembers={members}
      initialInvitations={initialInvitations}
    />
  );
}

export default function MembersPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Members</h1>
        <p className="text-sm text-muted-foreground">
          Manage organization membership and per-workspace roles.
        </p>
      </div>
      <Suspense fallback={<ListContentSkeleton cards={3} rows={4} headerInCard />}>
        <MembersLoader params={params} />
      </Suspense>
    </div>
  );
}
