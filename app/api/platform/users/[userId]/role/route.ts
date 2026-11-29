import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { ConflictError, handleApiError } from "@/lib/errors/app-error";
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

    const { supabase } = await requireSuperAdmin();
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

    return NextResponse.json(
      { data: { user_id: targetUserId, is_super_admin: Boolean(data) } },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
