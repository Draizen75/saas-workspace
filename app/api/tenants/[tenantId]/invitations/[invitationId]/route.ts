import { NextRequest, NextResponse } from "next/server";
import { requireActiveTenantAdmin } from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { parseUuidParam } from "@/lib/validation/schemas";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string; invitationId: string }> }
) {
  try {
    const { tenantId: rawTenantId, invitationId: rawInvitationId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const invitationId = parseUuidParam(rawInvitationId, "invitationId");

    const { supabase } = await requireActiveTenantAdmin(tenantId);

    const { data, error } = await supabase
      .from("tenant_invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("tenant_id", tenantId)
      .eq("id", invitationId)
      .is("accepted_at", null)
      .is("revoked_at", null)
      .select("id")
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!data) {
      throw new NotFoundError("Pending invitation not found");
    }

    return NextResponse.json({ data: { revoked: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
