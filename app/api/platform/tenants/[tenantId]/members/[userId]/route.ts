import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  parseUuidParam,
  updateMemberRoleSchema,
} from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; userId: string }> }
) {
  try {
    const { tenantId: rawTenantId, userId: rawUserId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const userId = parseUuidParam(rawUserId, "userId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, updateMemberRoleSchema);

    const { data: roleRow, error: roleError } = await supabase
      .from("roles")
      .select("id, name")
      .eq("name", body.role)
      .single();

    if (roleError || !roleRow) {
      throw new NotFoundError("Role not found");
    }

    const { data, error } = await supabase
      .from("memberships")
      .update({ role_id: roleRow.id })
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .select("id, tenant_id, user_id, role_id, created_at")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Member not found in organization");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "member.role_updated",
      targetType: "membership",
      targetId: `${tenantId}:${userId}`,
      targetLabel: `${userId} (${roleRow.name})`,
      metadata: { tenantId, userId, role: roleRow.name },
    });

    return NextResponse.json(
      { data: { ...data, role: roleRow.name } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string; userId: string }> }
) {
  try {
    const { tenantId: rawTenantId, userId: rawUserId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const userId = parseUuidParam(rawUserId, "userId");

    const { supabase, user } = await requireSuperAdmin();

    const { data, error } = await supabase
      .from("memberships")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Member not found in organization");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "member.removed",
      targetType: "membership",
      targetId: `${tenantId}:${userId}`,
      targetLabel: userId,
      metadata: { tenantId, userId },
    });

    return NextResponse.json({ data: { removed: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
