import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";
import { assertCanAddMember } from "@/lib/billing/quotas";
import {
  addMemberSchema,
  parseJsonBody,
  parseUuidParam,
} from "@/lib/validation/schemas";
import { sendTargetedNotifications } from "@/lib/activity/record";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase } = await requireTenantMember(tenantId);

    const { data, error } = await supabase
      .from("memberships")
      .select(
        `
        id,
        tenant_id,
        user_id,
        created_at,
        role:roles ( id, name ),
        profile:profiles ( id, email, full_name, avatar_url )
      `
      )
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true });

    if (error) {
      throw error;
    }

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
    const body = await parseJsonBody(request, addMemberSchema);

    await assertCanAddMember(supabase, tenant);

    const { data, error } = await supabase.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantId,
      p_email: body.email,
      p_role_name: body.role,
    });

    if (error) {
      throw error;
    }

    const addedUserId = (data as { user_id?: string } | null)?.user_id;
    if (addedUserId) {
      await sendTargetedNotifications(supabase, {
        tenantId,
        actorId: user.id,
        recipientIds: [addedUserId],
        type: "member_added",
        title: `Added to ${tenant.name}`,
        body: `You were added as a ${body.role}.`,
        link: `/workspace/${tenantId}`,
      });
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
