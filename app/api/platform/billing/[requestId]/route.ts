import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import {
  ConflictError,
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import {
  parseJsonBody,
  parseUuidParam,
  reviewPaymentRequestSchema,
} from "@/lib/validation/schemas";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const { requestId: rawRequestId } = await context.params;
    const requestId = parseUuidParam(rawRequestId, "requestId");

    const { supabase } = await requireSuperAdmin();
    const body = await parseJsonBody(request, reviewPaymentRequestSchema);

    const { data, error } = await supabase.rpc("review_payment_request", {
      p_request_id: requestId,
      p_decision: body.decision,
      p_review_note: body.reviewNote,
    });

    if (error) {
      if (error.code === "P0002") throw new NotFoundError(error.message);
      if (error.code === "42501") throw new ForbiddenError(error.message);
      if (error.code === "23505") throw new ConflictError(error.message);
      throw error;
    }

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
