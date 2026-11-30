import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireActiveTenantMember,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import {
  ForbiddenError,
  handleApiError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors/app-error";
import {
  parseJsonBody,
  parseUuidParam,
  updateTaskSchema,
} from "@/lib/validation/schemas";
import {
  recordActivity,
  sendTargetedNotifications,
} from "@/lib/activity/record";
import { getTenantPlan } from "@/lib/billing/plans";
import { assertCanMutateTask } from "@/lib/billing/quotas";

export async function GET(
  _request: NextRequest,
  context: {
    params: Promise<{ tenantId: string; projectId: string; taskId: string }>;
  }
) {
  try {
    const {
      tenantId: rawTenantId,
      projectId: rawProjectId,
      taskId: rawTaskId,
    } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");
    const taskId = parseUuidParam(rawTaskId, "taskId");

    const { supabase } = await requireTenantMember(tenantId);

    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .eq("id", taskId)
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Task not found");

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: {
    params: Promise<{ tenantId: string; projectId: string; taskId: string }>;
  }
) {
  try {
    const {
      tenantId: rawTenantId,
      projectId: rawProjectId,
      taskId: rawTaskId,
    } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");
    const taskId = parseUuidParam(rawTaskId, "taskId");

    const { supabase, user, role, tenant } =
      await requireActiveTenantMember(tenantId);
    const body = await parseJsonBody(request, updateTaskSchema);

    await assertCanMutateTask(supabase, tenant, projectId);

    const effectivePlan = getTenantPlan(tenant);
    if (
      effectivePlan === "free" &&
      ((typeof body.completion_note === "string" &&
        body.completion_note.trim().length > 0) ||
        (typeof body.proof_url === "string" && body.proof_url.trim().length > 0))
    ) {
      throw new ForbiddenError(
        "Completion proof notes and links require the Pro plan."
      );
    }

    const { data: existing, error: existingErr } = await supabase
      .from("tasks")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .eq("id", taskId)
      .maybeSingle();

    if (existingErr) throw existingErr;
    if (!existing) throw new NotFoundError("Task not found");

    // Members can only update the status of tasks assigned to them.
    if (role !== "admin") {
      if (existing.assigned_to !== user.id) {
        throw new ForbiddenError("You can only update tasks assigned to you");
      }
      const hasAdminOnlyFields =
        body.title !== undefined ||
        body.description !== undefined ||
        body.priority !== undefined ||
        body.assigned_to !== undefined ||
        body.due_date !== undefined;

      if (hasAdminOnlyFields) {
        throw new ForbiddenError(
          "Only organization administrators can modify task metadata or assignment"
        );
      }
    }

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

    const updates: Record<string, string | null> = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.status !== undefined) updates.status = body.status;
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.assigned_to !== undefined) updates.assigned_to = body.assigned_to;
    if (body.due_date !== undefined) updates.due_date = body.due_date;

    if (body.status === "done") {
      if (existing.status !== "done") {
        updates.completed_at = new Date().toISOString();
        updates.completed_by = user.id;
      }
      if (body.completion_note !== undefined) {
        updates.completion_note = body.completion_note || null;
      }
      if (body.proof_url !== undefined) {
        updates.proof_url = body.proof_url || null;
      }
    } else if (body.status !== undefined) {
      // Reopening a task clears prior completion proof
      updates.completed_at = null;
      updates.completed_by = null;
      updates.completion_note = null;
      updates.proof_url = null;
    } else {
      if (body.completion_note !== undefined) {
        updates.completion_note = body.completion_note || null;
      }
      if (body.proof_url !== undefined) {
        updates.proof_url = body.proof_url || null;
      }
    }

    const { data, error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .eq("id", taskId)
      .select("*")
      .single();

    if (error) throw error;

    const statusChanged =
      body.status !== undefined && body.status !== existing.status;
    const assigneeChanged =
      body.assigned_to !== undefined &&
      body.assigned_to !== existing.assigned_to;

    await Promise.all([
      recordActivity(supabase, {
        tenantId,
        actorId: user.id,
        entityType: "task",
        entityId: data.id,
        entityTitle: data.title,
        action: statusChanged ? "status_changed" : "updated",
        metadata: {
          project_id: projectId,
          ...(statusChanged
            ? { previous_status: existing.status, status: data.status }
            : {}),
          ...(data.status === "done" && data.completion_note
            ? { completion_note: data.completion_note }
            : {}),
          ...(data.status === "done" && data.proof_url
            ? { has_proof: true }
            : {}),
        },
      }),
      assigneeChanged && data.assigned_to
        ? sendTargetedNotifications(supabase, {
            tenantId,
            actorId: user.id,
            recipientIds: [data.assigned_to],
            type: "task_assigned",
            title: `Task assigned: ${data.title}`,
            body: `Priority: ${data.priority}`,
            link: `/workspace/${tenantId}/projects/${projectId}`,
          })
        : Promise.resolve(),
      statusChanged
        ? sendTargetedNotifications(supabase, {
            tenantId,
            actorId: user.id,
            recipientIds: [data.assigned_to, existing.created_by],
            type: "task_updated",
            title: `Task ${data.status.replace("_", " ")}: ${data.title}`,
            body: `Task status updated to ${data.status.replace("_", " ")}.`,
            link: `/workspace/${tenantId}/projects/${projectId}`,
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
  context: {
    params: Promise<{ tenantId: string; projectId: string; taskId: string }>;
  }
) {
  try {
    const {
      tenantId: rawTenantId,
      projectId: rawProjectId,
      taskId: rawTaskId,
    } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const projectId = parseUuidParam(rawProjectId, "projectId");
    const taskId = parseUuidParam(rawTaskId, "taskId");

    const { supabase, user } = await requireActiveTenantAdmin(tenantId);

    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .eq("id", taskId)
      .select("id, title")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Task not found");

    await recordActivity(supabase, {
      tenantId,
      actorId: user.id,
      entityType: "task",
      entityId: data.id,
      entityTitle: data.title,
      action: "deleted",
      metadata: { project_id: projectId },
    });

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
