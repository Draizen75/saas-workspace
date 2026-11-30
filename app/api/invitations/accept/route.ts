import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  ConflictError,
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import { hashInviteToken } from "@/lib/invitations/tokens";
import {
  acceptInvitationSchema,
  parseJsonBody,
} from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth();
    const body = await parseJsonBody(request, acceptInvitationSchema);
    const tokenHash = hashInviteToken(body.token);

    const { data, error } = await supabase.rpc("accept_tenant_invitation", {
      p_token_hash: tokenHash,
    });

    if (error) {
      if (error.code === "P0002") {
        throw new NotFoundError(error.message);
      }
      if (error.code === "42501") {
        throw new ForbiddenError(error.message);
      }
      if (error.code === "23505") {
        throw new ConflictError(error.message);
      }
      throw error;
    }

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
