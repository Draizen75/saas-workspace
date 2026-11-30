import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";
import { assertCanCreateProject } from "@/lib/billing/quotas";
import {
  createProjectSchema,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/validation/schemas";
import {
  getOtherAdminIds,
  recordActivity,
  sendTargetedNotifications,
} from "@/lib/activity/record";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase } = await requireTenantMember(tenantId);

    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });

    if (error) throw error;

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
    const body = await parseJsonBody(request, createProjectSchema);

    await assertCanCreateProject(supabase, tenant);

    const { data, error } = await supabase
      .from("projects")
      .insert({
        tenant_id: tenantId,
        name: body.name,
        description: body.description,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error) throw error;

    const adminRecipients = await getOtherAdminIds(supabase, tenantId, user.id);
    await Promise.all([
      recordActivity(supabase, {
        tenantId,
        actorId: user.id,
        entityType: "project",
        entityId: data.id,
        entityTitle: data.name,
        action: "created",
      }),
      sendTargetedNotifications(supabase, {
        tenantId,
        actorId: user.id,
        recipientIds: adminRecipients,
        type: "project_created",
        title: `New project: ${data.name}`,
        body: "A new project was created in your workspace.",
        link: `/workspace/${tenantId}/projects/${data.id}`,
      }),
    ]);

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
