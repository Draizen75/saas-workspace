import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { handleApiError } from "@/lib/errors/app-error";
import { createTenantSchema, parseJsonBody } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const { supabase, user } = await requireAuth();

    const { data, error } = await supabase
      .from("memberships")
      .select(
        `
        role:roles ( name ),
        tenant:tenants (
          id,
          name,
          slug,
          status,
          created_at,
          updated_at
        )
      `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) {
      throw error;
    }

    const tenants = (data ?? [])
      .map((row) => {
        const tenant = Array.isArray(row.tenant) ? row.tenant[0] : row.tenant;
        const role = Array.isArray(row.role) ? row.role[0] : row.role;
        if (!tenant || !role) return null;
        return {
          ...tenant,
          role: role.name,
        };
      })
      .filter(Boolean);

    return NextResponse.json({ data: tenants }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuth();
    const body = await parseJsonBody(request, createTenantSchema);

    const { data, error } = await supabase.rpc("create_tenant_with_admin", {
      p_name: body.name,
      p_slug: body.slug,
    });

    if (error) {
      throw error;
    }

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
