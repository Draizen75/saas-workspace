import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  parseUuidParam,
  updateProjectSchema,
} from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; projectId: string }> }
) {
  try {
    const { tenantId: rawTenantId, projectId: rawProjectId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, updateProjectSchema);

    const updates: Record<string, string> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.status !== undefined) updates.status = body.status;

    const { data, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", projectId)
      .eq("tenant_id", tenantId)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Project not found");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action:
        body.status === "archived"
          ? "project.archived"
          : body.status === "active"
            ? "project.restored"
            : "project.updated",
      targetType: "project",
      targetId: projectId,
      targetLabel: data.name,
      metadata: { tenantId, ...updates },
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string; projectId: string }> }
) {
  try {
    const { tenantId: rawTenantId, projectId: rawProjectId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");

    const { supabase, user } = await requireSuperAdmin();

    const { data, error } = await supabase
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("tenant_id", tenantId)
      .select("id, name")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Project not found");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "project.deleted",
      targetType: "project",
      targetId: projectId,
      targetLabel: data.name ?? projectId,
      metadata: { tenantId },
    });

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
