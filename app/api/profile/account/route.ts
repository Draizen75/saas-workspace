import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  ConflictError,
  handleApiError,
  UnauthorizedError,
} from "@/lib/errors/app-error";
import { deleteAccountSchema, parseJsonBody } from "@/lib/validation/schemas";
import { enforceRateLimit } from "@/lib/rate-limit/limiter";

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, user } = await requireAuth();
    await enforceRateLimit({
      key: `account-delete:${user.id}`,
      limit: 5,
      windowMs: 15 * 60_000,
    });
    await parseJsonBody(request, deleteAccountSchema);

    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      if (error.code === "P0001") {
        throw new ConflictError(error.message);
      }
      if (error.code === "42501") {
        throw new UnauthorizedError(error.message);
      }
      throw error;
    }

    await supabase.auth.signOut();
    return NextResponse.json({ data: { deleted: true } });
  } catch (error) {
    return handleApiError(error);
  }
}
