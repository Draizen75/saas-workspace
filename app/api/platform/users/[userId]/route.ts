import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import {
  ConflictError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import { parseJsonBody, parseUuidParam } from "@/lib/validation/schemas";

const platformUpdateUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(120, "Full name must be at most 120 characters"),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId: rawUserId } = await context.params;
    const targetUserId = parseUuidParam(rawUserId, "userId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, platformUpdateUserSchema);

    const { data, error } = await supabase
      .from("profiles")
      .update({ full_name: body.fullName })
      .eq("id", targetUserId)
      .select("id, email, full_name, updated_at")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("User not found");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "user.updated",
      targetType: "user",
      targetId: targetUserId,
      targetLabel: data.full_name || data.email || targetUserId,
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId: rawUserId } = await context.params;
    const targetUserId = parseUuidParam(rawUserId, "userId");

    const { supabase, user } = await requireSuperAdmin();

    const { error } = await supabase.rpc("platform_delete_user", {
      p_target_user_id: targetUserId,
    });

    if (error) {
      if (error.code === "P0001") {
        throw new ConflictError(error.message);
      }
      if (error.code === "P0002") {
        throw new NotFoundError(error.message);
      }
      throw error;
    }

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "user.deleted",
      targetType: "user",
      targetId: targetUserId,
      targetLabel: targetUserId,
    });

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
