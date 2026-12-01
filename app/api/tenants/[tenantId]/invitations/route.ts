import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantAdmin,
} from "@/lib/authorization/rbac";
import { ConflictError, handleApiError } from "@/lib/errors/app-error";
import { assertCanAddMember } from "@/lib/billing/quotas";
import { enforceRateLimit } from "@/lib/rate-limit/limiter";
import { generateInviteToken } from "@/lib/invitations/tokens";
import {
  createInvitationSchema,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase } = await requireTenantAdmin(tenantId);

    const { data, error } = await supabase
      .from("tenant_invitations")
      .select(
        "id, email, role_name, expires_at, accepted_at, revoked_at, created_at"
      )
      .eq("tenant_id", tenantId)
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw error;
    }

    return NextResponse.json({ data: data ?? [] }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase, user, tenant } = await requireActiveTenantAdmin(tenantId);
    await enforceRateLimit({
      key: `invite-create:${tenantId}:${user.id}`,
      limit: 20,
      windowMs: 60_000,
    });
    const body = await parseJsonBody(request, createInvitationSchema);

    await assertCanAddMember(supabase, tenant);

    // Check if an existing member already has this email
    const { data: existingMembers } = await supabase
      .from("memberships")
      .select("id, profile:profiles!inner(email)")
      .eq("tenant_id", tenantId)
      .ilike("profiles.email", body.email)
      .limit(1);

    if (existingMembers && existingMembers.length > 0) {
      throw new ConflictError(
        "A user with this email is already a member of this organization"
      );
    }

    // Revoke any expired or stale pending invite for this email before issuing a fresh token
    await supabase
      .from("tenant_invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("tenant_id", tenantId)
      .ilike("email", body.email)
      .is("accepted_at", null)
      .is("revoked_at", null);

    const { token, tokenHash } = generateInviteToken();
    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await supabase
      .from("tenant_invitations")
      .insert({
        tenant_id: tenantId,
        email: body.email,
        role_name: body.role,
        token_hash: tokenHash,
        invited_by: user.id,
        expires_at: expiresAt,
      })
      .select("id, email, role_name, expires_at, created_at")
      .single();

    if (error) {
      throw error;
    }

    const origin = request.nextUrl.origin;
    const inviteUrl = `${origin}/invite?token=${encodeURIComponent(token)}`;

    return NextResponse.json(
      { data: { invitation: data, inviteUrl } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
