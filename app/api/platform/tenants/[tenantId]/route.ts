import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  parseUuidParam,
  platformUpdateTenantSchema,
} from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase } = await requireSuperAdmin();

    const [{ data: tenant, error }, { data: members }, { data: metricsRows }] =
      await Promise.all([
        supabase
          .from("tenants")
          .select("*")
          .eq("id", tenantId)
          .maybeSingle(),
        supabase
          .from("memberships")
          .select(
            `
            id,
            user_id,
            created_at,
            role:roles ( name ),
            profile:profiles ( email, full_name )
          `
          )
          .eq("tenant_id", tenantId)
          .order("created_at", { ascending: true }),
        supabase.rpc("platform_get_tenant_metrics", { p_tenant_id: tenantId }),
      ]);

    if (error) throw error;
    if (!tenant) throw new NotFoundError("Tenant not found");

    const metrics = Array.isArray(metricsRows) ? metricsRows[0] : metricsRows;

    return NextResponse.json(
      {
        data: {
          tenant,
          members: members ?? [],
          metrics: metrics ?? {
            member_count: members?.length ?? 0,
            project_count: 0,
            task_count: 0,
            message_count: 0,
          },
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, platformUpdateTenantSchema);

    const updates: Record<string, string | null> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.slug !== undefined) updates.slug = body.slug;
    if (body.status !== undefined) updates.status = body.status;
    if (body.plan !== undefined) {
      const now = new Date();
      updates.plan = body.plan;
      updates.plan_updated_at = now.toISOString();
      if (body.plan === "pro") {
        const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        updates.plan_started_at = now.toISOString();
        updates.plan_expires_at = expiresAt.toISOString();
      } else {
        updates.plan_started_at = null;
        updates.plan_expires_at = null;
      }
    }

    const { data, error } = await supabase
      .from("tenants")
      .update(updates)
      .eq("id", tenantId)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Tenant not found");

    const action =
      body.status !== undefined
        ? body.status === "suspended"
          ? "tenant.suspended"
          : "tenant.activated"
        : body.plan !== undefined
          ? "tenant.plan_updated"
          : "tenant.updated";

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action,
      targetType: "tenant",
      targetId: tenantId,
      targetLabel: data.name,
      metadata: body,
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase, user } = await requireSuperAdmin();

    const { data, error } = await supabase
      .from("tenants")
      .delete()
      .eq("id", tenantId)
      .select("id, name")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError("Tenant not found");

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "tenant.deleted",
      targetType: "tenant",
      targetId: tenantId,
      targetLabel: data.name ?? tenantId,
    });

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
