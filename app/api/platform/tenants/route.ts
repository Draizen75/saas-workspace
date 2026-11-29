import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const { supabase } = await requireSuperAdmin();

    const [{ data: tenants, error }, { data: memberships, error: memErr }] =
      await Promise.all([
        supabase
          .from("tenants")
          .select("id, name, slug, status, created_at, updated_at")
          .order("created_at", { ascending: false }),
        supabase.from("memberships").select("tenant_id"),
      ]);

    if (error) throw error;
    if (memErr) throw memErr;

    const counts = new Map<string, number>();
    for (const m of memberships ?? []) {
      counts.set(m.tenant_id, (counts.get(m.tenant_id) ?? 0) + 1);
    }

    const enriched = (tenants ?? []).map((t) => ({
      ...t,
      member_count: counts.get(t.id) ?? 0,
    }));

    return NextResponse.json({ data: enriched }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
