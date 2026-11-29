import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { handleApiError } from "@/lib/errors/app-error";

export async function GET() {
  try {
    const { supabase } = await requireSuperAdmin();

    const { data, error } = await supabase
      .from("tenants")
      .select("id, name, slug, status, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ data: data ?? [] }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
