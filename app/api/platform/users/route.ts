import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const { supabase } = await requireSuperAdmin();

    const [
      { data: profiles, error: profErr },
      { data: memberships, error: memErr },
      { data: platformRoles, error: prErr },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("memberships").select("user_id"),
      supabase
        .from("platform_roles")
        .select("user_id, role")
        .eq("role", "super_admin"),
    ]);

    if (profErr) throw profErr;
    if (memErr) throw memErr;
    if (prErr) throw prErr;

    const orgCounts = new Map<string, number>();
    for (const m of memberships ?? []) {
      orgCounts.set(m.user_id, (orgCounts.get(m.user_id) ?? 0) + 1);
    }

    const superAdminIds = new Set(
      (platformRoles ?? []).map((r) => r.user_id as string)
    );

    const data = (profiles ?? []).map((p) => ({
      ...p,
      org_count: orgCounts.get(p.id) ?? 0,
      is_super_admin: superAdminIds.has(p.id),
    }));

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
