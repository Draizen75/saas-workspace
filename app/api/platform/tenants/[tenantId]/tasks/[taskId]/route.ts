import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  parseUuidParam,
  updateTaskSchema,
} from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; taskId: string }> }
) {
  try {
    const { tenantId: rawTenantId, taskId: rawTaskId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const taskId = parseUuidParam(rawTaskId, "taskId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, updateTaskSchema);

    const updates: Record<string, string | null> = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.status !== undefined) updates.status = body.status;
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.assigned_to !== undefined) updates.assigned_to = body.assigned_to;
    if (body.due_date !== undefined) updates.due_date = body.due_date;
    if (body.completion_note !== undefined)
      updates.completion_note = body.completion_note;
    if (body.proof_url !== undefined) updates.proof_url = body.proof_url;

    const { data, error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("id", taskId)
      .eq("tenant_id", tenantId)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Task not found");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "task.updated",
      targetType: "task",
      targetId: taskId,
      targetLabel: data.title,
      metadata: { tenantId, ...updates },
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string; taskId: string }> }
) {
  try {
    const { tenantId: rawTenantId, taskId: rawTaskId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const taskId = parseUuidParam(rawTaskId, "taskId");

    const { supabase, user } = await requireSuperAdmin();

    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("tenant_id", tenantId)
      .select("id, title")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Task not found");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "task.deleted",
      targetType: "task",
      targetId: taskId,
      targetLabel: data.title ?? taskId,
      metadata: { tenantId },
    });

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
