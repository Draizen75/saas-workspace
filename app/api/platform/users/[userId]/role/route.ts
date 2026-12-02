import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { ConflictError, handleApiError } from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  parseUuidParam,
  platformSetSuperAdminSchema,
} from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId: rawUserId } = await context.params;
    const targetUserId = parseUuidParam(rawUserId, "userId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, platformSetSuperAdminSchema);

    const { data, error } = await supabase.rpc("set_platform_super_admin", {
      p_target_user_id: targetUserId,
      p_grant: body.isSuperAdmin,
    });

    if (error) {
      if (error.code === "P0001") {
        throw new ConflictError(error.message);
      }
      throw error;
    }

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: body.isSuperAdmin
        ? "user.super_admin_granted"
        : "user.super_admin_revoked",
      targetType: "user",
      targetId: targetUserId,
      targetLabel: targetUserId,
    });

    return NextResponse.json(
      { data: { user_id: targetUserId, is_super_admin: Boolean(data) } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
