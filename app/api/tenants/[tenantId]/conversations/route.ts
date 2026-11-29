import { NextRequest, NextResponse } from "next/server";
import { requireTenantMember } from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";
import { parseUuidParam } from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase } = await requireTenantMember(tenantId);

    const { data, error } = await supabase
      .from("conversations")
      .select("id, tenant_id, name, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ data: data ?? [] }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
