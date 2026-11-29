import { NextRequest, NextResponse } from "next/server";
import { requireActiveTenantAdmin } from "@/lib/authorization/rbac";
import {
  ConflictError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import {
  parseJsonBody,
  parseUuidParam,
  updateMemberRoleSchema,
} from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; userId: string }> }
) {
  try {
    const { tenantId: rawTenantId, userId: rawUserId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const targetUserId = parseUuidParam(rawUserId, "userId");

    const { supabase } = await requireActiveTenantAdmin(tenantId);
    const body = await parseJsonBody(request, updateMemberRoleSchema);

    // Ensure the target membership exists
    const { data: existing, error: existingErr } = await supabase
      .from("memberships")
      .select("id, role:roles(name)")
      .eq("tenant_id", tenantId)
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (existingErr) throw existingErr;
    if (!existing) {
      throw new NotFoundError("Member not found in this organization");
    }

    const existingRole = Array.isArray(existing.role)
      ? existing.role[0]?.name
      : (existing.role as { name: string } | null)?.name;

    // Prevent demoting the last remaining admin
    if (existingRole === "admin" && body.role === "member") {
      const { data: admins, error: adminsErr } = await supabase
        .from("memberships")
        .select("id, roles!inner(name)")
        .eq("tenant_id", tenantId)
        .eq("roles.name", "admin");

      if (adminsErr) throw adminsErr;
      if ((admins?.length ?? 0) <= 1) {
        throw new ConflictError(
          "Cannot demote the last administrator of an organization"
        );
      }
    }

    const { data: roleRow, error: roleErr } = await supabase
      .from("roles")
      .select("id")
      .eq("name", body.role)
      .single();

    if (roleErr) throw roleErr;

    const { data, error } = await supabase
      .from("memberships")
      .update({ role_id: roleRow.id })
      .eq("tenant_id", tenantId)
      .eq("user_id", targetUserId)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string; userId: string }> }
) {
  try {
    const { tenantId: rawTenantId, userId: rawUserId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const targetUserId = parseUuidParam(rawUserId, "userId");

    const { supabase } = await requireActiveTenantAdmin(tenantId);

    const { data: existing, error: existingErr } = await supabase
      .from("memberships")
      .select("id, role:roles(name)")
      .eq("tenant_id", tenantId)
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (existingErr) throw existingErr;
    if (!existing) {
      throw new NotFoundError("Member not found in this organization");
    }

    const existingRole = Array.isArray(existing.role)
      ? existing.role[0]?.name
      : (existing.role as { name: string } | null)?.name;

    if (existingRole === "admin") {
      const { data: admins, error: adminsErr } = await supabase
        .from("memberships")
        .select("id, roles!inner(name)")
        .eq("tenant_id", tenantId)
        .eq("roles.name", "admin");

      if (adminsErr) throw adminsErr;
      if ((admins?.length ?? 0) <= 1) {
        throw new ConflictError(
          "Cannot remove the last administrator of an organization"
        );
      }
    }

    const { error } = await supabase
      .from("memberships")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("user_id", targetUserId);

    if (error) throw error;

    return NextResponse.json({ data: { removed: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
