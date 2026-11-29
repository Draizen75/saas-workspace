import { NextRequest, NextResponse } from "next/server";
import {
  requireActiveTenantMember,
  requireTenantMember,
} from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import {
  parseJsonBody,
  parseUuidParam,
  sendMessageSchema,
} from "@/lib/validation/schemas";
import type { Message, Profile } from "@/types/database";

type SenderSummary = Pick<Profile, "id" | "email" | "full_name" | "avatar_url">;

export async function GET(
  _request: NextRequest,
  context: {
    params: Promise<{ tenantId: string; conversationId: string }>;
  }
) {
  try {
    const { tenantId: rawTenantId, conversationId: rawConversationId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const conversationId = parseUuidParam(rawConversationId, "conversationId");

    const { supabase, user } = await requireTenantMember(tenantId);

    const { data: conversation, error: convErr } = await supabase
      .from("conversations")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", conversationId)
      .maybeSingle();

    if (convErr) throw convErr;
    if (!conversation) throw new NotFoundError("Conversation not found");

    const [{ data: rows, error }, { data: hiddenRows }] = await Promise.all([
      supabase
        .from("messages")
        .select("id, tenant_id, conversation_id, sender_id, content, created_at")
        .eq("tenant_id", tenantId)
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100),
      supabase
        .from("message_hides")
        .select("message_id")
        .eq("tenant_id", tenantId)
        .eq("user_id", user.id),
    ]);

    if (error) throw error;

    const hiddenIds = new Set(
      (hiddenRows ?? []).map((row) => row.message_id as string)
    );
    const messages = ((rows ?? []) as Message[]).filter(
      (m) => !hiddenIds.has(m.id)
    );
    const senderIds = [...new Set(messages.map((m) => m.sender_id))];
    const senderMap = new Map<string, SenderSummary>();

    if (senderIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url")
        .in("id", senderIds);

      for (const p of (profiles ?? []) as SenderSummary[]) {
        senderMap.set(p.id, p);
      }
    }

    const enriched = messages.map((m) => ({
      ...m,
      sender: senderMap.get(m.sender_id) ?? null,
    }));

    return NextResponse.json({ data: enriched }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: {
    params: Promise<{ tenantId: string; conversationId: string }>;
  }
) {
  try {
    const { tenantId: rawTenantId, conversationId: rawConversationId } =
      await context.params;
    const tenantId = parseUuidParam(rawTenantId, "tenantId");
    const conversationId = parseUuidParam(rawConversationId, "conversationId");

    const { supabase, user } = await requireActiveTenantMember(tenantId);
    const body = await parseJsonBody(request, sendMessageSchema);

    const { data: conversation, error: convErr } = await supabase
      .from("conversations")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("id", conversationId)
      .maybeSingle();

    if (convErr) throw convErr;
    if (!conversation) throw new NotFoundError("Conversation not found");

    const { data: inserted, error } = await supabase
      .from("messages")
      .insert({
        tenant_id: tenantId,
        conversation_id: conversationId,
        sender_id: user.id,
        content: body.content,
      })
      .select("id, tenant_id, conversation_id, sender_id, content, created_at")
      .single();

    if (error) throw error;

    const { data: senderProfile } = await supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json(
      { data: { ...inserted, sender: senderProfile ?? null } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
