import { NextRequest, NextResponse } from "next/server";
import { requireActiveTenantMember } from "@/lib/authorization/rbac";
import {
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/errors/app-error";
import { parseUuidParam } from "@/lib/validation/schemas";

export async function DELETE(
  _request: NextRequest,
  context: {
    params: Promise<{
      tenantId: string;
      conversationId: string;
      messageId: string;
    }>;
  }
) {
  try {
    const {
      tenantId: rawTenantId,
      conversationId: rawConversationId,
      messageId: rawMessageId,
    } = await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const conversationId = parseUuidParam(rawConversationId, "conversationId");
    const messageId = parseUuidParam(rawMessageId, "messageId");

    const { supabase, user, role } = await requireActiveTenantMember(tenantId);

    const { data: existing, error: fetchErr } = await supabase
      .from("messages")
      .select("id, sender_id")
      .eq("tenant_id", tenantId)
      .eq("conversation_id", conversationId)
      .eq("id", messageId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existing) throw new NotFoundError("Message not found");

    if (existing.sender_id !== user.id && role !== "admin") {
      throw new ForbiddenError(
        "Only the sender or an organization administrator can delete this message"
      );
    }

    const { error } = await supabase
      .from("messages")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("conversation_id", conversationId)
      .eq("id", messageId);

    if (error) throw error;

    return NextResponse.json({ data: { deleted: true } }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
