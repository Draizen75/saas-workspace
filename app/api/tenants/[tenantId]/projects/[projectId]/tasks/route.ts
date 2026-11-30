import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import {
  handleApiError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors/app-error";
import { assertCanCreateTask } from "@/lib/billing/quotas";
import {
  createTaskSchema,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/validation/schemas";
import {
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

    // Ensure project belongs to this tenant
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .maybeSingle();

    if (projectErr) throw projectErr;
    if (!project) throw new NotFoundError("Project not found");

    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ data: data ?? [] }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; projectId: string }> }
) {
  try {
    const { tenantId: rawTenantId, projectId: rawProjectId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");

    const { supabase, user, tenant } = await requireActiveTenantAdmin(tenantId);
    const body = await parseJsonBody(request, createTaskSchema);

    await assertCanCreateTask(supabase, tenant, projectId);

    // Verify project exists in this tenant before insert
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", projectId)
      .maybeSingle();

    if (projectErr) throw projectErr;
    if (!project) throw new NotFoundError("Project not found");

    if (body.assigned_to) {
      const { data: assigneeMember, error: assigneeErr } = await supabase
        .from("memberships")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("user_id", body.assigned_to)
        .maybeSingle();

      if (assigneeErr) throw assigneeErr;
      if (!assigneeMember) {
        throw new ValidationError(
          "Assignee must be a member of this organization"
        );
      }
    }

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        tenant_id: tenantId,
        project_id: projectId,
        title: body.title,
        description: body.description,
        status: body.status,
        priority: body.priority,
        assigned_to: body.assigned_to,
        due_date: body.due_date,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error) throw error;

    await Promise.all([
      recordActivity(supabase, {
        tenantId,
        actorId: user.id,
        entityType: "task",
        entityId: data.id,
        entityTitle: data.title,
        action: "created",
        metadata: { project_id: projectId, priority: data.priority },
      }),
      sendTargetedNotifications(supabase, {
        tenantId,
        actorId: user.id,
        recipientIds: [data.assigned_to],
        type: "task_assigned",
        title: `Task assigned: ${data.title}`,
        body: `Priority: ${data.priority}`,
        link: `/workspace/${tenantId}/projects/${projectId}`,
      }),
    ]);

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
