import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireTenantMember } from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";
import { parseJsonBody, parseUuidParam } from "@/lib/validation/schemas";

const markReadSchema = z.object({
  notificationId: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
});

function isMissingNotificationsTable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return code === "42P01" || code === "PGRST205";
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId: rawTenantId } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");

    const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "30");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100)
      : 30;

    const { supabase, user } = await requireTenantMember(tenantId);

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      if (isMissingNotificationsTable(error)) {
        return NextResponse.json(
          { data: [], unreadCount: 0 },
          { status: 200 }
        );
      }
      throw error;
    }

    const items = data ?? [];
    const unreadCount = items.filter((n) => !n.read_at).length;

    return NextResponse.json(
      { data: items, unreadCount },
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

    const { supabase, user } = await requireTenantMember(tenantId);
    const body = await parseJsonBody(request, markReadSchema);
    const now = new Date().toISOString();

    let query = supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("tenant_id", tenantId)
      .eq("user_id", user.id)
      .is("read_at", null);

    if (body.notificationId && !body.markAll) {
      query = query.eq("id", body.notificationId);
    }

    const { error } = await query;
    if (error && !isMissingNotificationsTable(error)) {
      throw error;
    }

    return NextResponse.json({ data: { updated: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
