import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import {
  parseJsonBody,
  parseUuidParam,
  updateProjectSchema,
} from "@/lib/validation/schemas";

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

    const { supabase } = await requireActiveTenantAdmin(tenantId);
    const body = await parseJsonBody(request, updateProjectSchema);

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

    const { supabase } = await requireActiveTenantAdmin(tenantId);

    const { data, error } = await supabase
      .from("projects")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Project not found");

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
