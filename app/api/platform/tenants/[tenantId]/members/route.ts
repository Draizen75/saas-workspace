import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import {
  ConflictError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
import {
  parseJsonBody,
  parseUuidParam,
  uuidSchema,
} from "@/lib/validation/schemas";

const assignMemberSchema = z.object({
  userId: uuidSchema,
  role: z.enum(["admin", "member"]).default("member"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const { supabase, user } = await requireSuperAdmin();
    const body = await parseJsonBody(request, assignMemberSchema);

    const [{ data: tenant }, { data: profile }, { data: roleRow }] =
      await Promise.all([
        supabase
          .from("tenants")
          .select("id, name, slug")
          .eq("id", tenantId)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("id, email, full_name")
          .eq("id", body.userId)
          .maybeSingle(),
        supabase
          .from("roles")
          .select("id, name")
          .eq("name", body.role)
          .single(),
      ]);

    if (!tenant) throw new NotFoundError("Tenant not found");
    if (!profile) throw new NotFoundError("User not found");
    if (!roleRow) throw new NotFoundError("Role not found");

    const { data, error } = await supabase
      .from("memberships")
      .insert({
        tenant_id: tenantId,
        user_id: body.userId,
        role_id: roleRow.id,
      })
      .select("id, tenant_id, user_id, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new ConflictError("User is already a member of this organization");
      }
      if (error.code === "P0001") {
        throw new ConflictError(error.message);
      }
      throw error;
    }

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action: "member.added",
      targetType: "membership",
      targetId: `${tenantId}:${body.userId}`,
      targetLabel: `${profile.full_name || profile.email} → ${tenant.name}`,
      metadata: {
        tenantId,
        tenantName: tenant.name,
        userId: body.userId,
        userEmail: profile.email,
        role: body.role,
      },
    });

    return NextResponse.json(
      {
        data: {
          id: data.id,
          userId: data.user_id,
          email: profile.email ?? "",
          fullName: profile.full_name,
          role: roleRow.name,
          createdAt: data.created_at,
          tenantName: tenant.name,
          tenantSlug: tenant.slug,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
