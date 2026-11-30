import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { assertCanCreateProject } from "@/lib/billing/quotas";
import {
  parseJsonBody,
  parseUuidParam,
  updateProjectSchema,
} from "@/lib/validation/schemas";
import {
  getOtherAdminIds,
  recordActivity,
  sendTargetedNotifications,
} from "@/lib/activity/record";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string; projectId: string }> }
) {
  try {
    const { tenantId: rawTenantId, projectId: rawProjectId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");

    const { supabase } = await requireTenantMember(tenantId);

    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Project not found");

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; projectId: string }> }
) {
  try {
    const { tenantId: rawTenantId, projectId: rawProjectId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");

    const { supabase, user, tenant } = await requireActiveTenantAdmin(tenantId);
    const body = await parseJsonBody(request, updateProjectSchema);

    if (body.status === "active") {
      const { data: currentProj } = await supabase
        .from("projects")
        .select("status")
        .eq("tenant_id", tenantId)
        .eq("id", projectId)
        .maybeSingle();

      if (currentProj && currentProj.status !== "active") {
        await assertCanCreateProject(supabase, tenant);
      }
    }

    const updates: Record<string, string> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.status !== undefined) updates.status = body.status;

    const { data, error } = await supabase
      .from("projects")
      .update(updates)
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Project not found");

    const action = body.status !== undefined ? "status_changed" : "updated";
    const adminRecipients = await getOtherAdminIds(supabase, tenantId, user.id);
    await Promise.all([
      recordActivity(supabase, {
        tenantId,
        actorId: user.id,
        entityType: "project",
        entityId: data.id,
        entityTitle: data.name,
        action,
        metadata: body.status ? { status: body.status } : {},
      }),
      body.status !== undefined
        ? sendTargetedNotifications(supabase, {
            tenantId,
            actorId: user.id,
            recipientIds: adminRecipients,
            type: "project_updated",
            title: `Project ${body.status}: ${data.name}`,
            body: `Project status was changed to ${body.status}.`,
            link: `/workspace/${tenantId}/projects/${data.id}`,
          })
        : Promise.resolve(),
    ]);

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

    const { supabase, user } = await requireActiveTenantAdmin(tenantId);

    const { data, error } = await supabase
      .from("projects")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .select("id, name")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Project not found");

    await recordActivity(supabase, {
      tenantId,
      actorId: user.id,
      entityType: "project",
      entityId: data.id,
      entityTitle: data.name,
      action: "deleted",
    });

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
