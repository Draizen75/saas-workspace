import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantAdmin,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";
import {
  parseJsonBody,
  parseUuidParam,
  updateTenantSchema,
} from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { tenant, role } = await requireTenantMember(tenantId);

    return NextResponse.json(
      { data: { ...tenant, role } },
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

    const { supabase } = await requireActiveTenantAdmin(tenantId);
    const body = await parseJsonBody(request, updateTenantSchema);

    const updates: Record<string, string> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.slug !== undefined) updates.slug = body.slug;

    const { data, error } = await supabase
      .from("tenants")
      .update(updates)
      .eq("id", tenantId)
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
