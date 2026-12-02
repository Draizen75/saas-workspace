import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import {
  ConflictError,
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import { recordPlatformAuditLog } from "@/lib/platform/audit";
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

    const { supabase, user } = await requireSuperAdmin();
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

    await recordPlatformAuditLog(supabase, {
      actorId: user.id,
      actorEmail: user.email,
      action:
        body.decision === "approved"
          ? "billing.approved"
          : "billing.rejected",
      targetType: "payment_request",
      targetId: requestId,
      targetLabel: `Payment request ${requestId.slice(0, 8)} (${body.decision})`,
      metadata: {
        decision: body.decision,
        reviewNote: body.reviewNote,
      },
    });

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
