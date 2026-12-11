import { NextRequest, NextResponse } from "next/server";
import { requireActiveTenantMember } from "@/lib/authorization/rbac";
import { handleApiError, NotFoundError } from "@/lib/errors/app-error";
import { parseUuidParam } from "@/lib/validation/schemas";

function isMissingSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205"
  );
}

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

    const { supabase, user } = await requireActiveTenantMember(tenantId);

    const { data: existing, error: fetchErr } = await supabase
      .from("messages")
      .select("id, sender_id")
      .eq("tenant_id", tenantId)
      .eq("conversation_id", conversationId)
      .eq("id", messageId)
      .maybeSingle();

    if (fetchErr) throw fetchErr;
    if (!existing) throw new NotFoundError("Message not found");

    // Only the original sender can unsend their message for everyone.
    if (existing.sender_id === user.id) {
      const unsentAt = new Date().toISOString();
      let { error: unsentErr } = await supabase
        .from("messages")
        .update({
          unsent_at: unsentAt,
          content: "[unsent]",
          ciphertext: null,
          iv: null,
          auth_tag: null,
          key_version: null,
        })
        .eq("tenant_id", tenantId)
        .eq("conversation_id", conversationId)
        .eq("id", messageId)
        .eq("sender_id", user.id);

      if (unsentErr && isMissingSchemaError(unsentErr)) {
        const retry = await supabase
          .from("messages")
          .update({
            unsent_at: unsentAt,
            content: "[unsent]",
          })
          .eq("tenant_id", tenantId)
          .eq("conversation_id", conversationId)
          .eq("id", messageId)
          .eq("sender_id", user.id);
        unsentErr = retry.error;
      }

      if (unsentErr) {
        if (!isMissingSchemaError(unsentErr)) {
          throw unsentErr;
        }
        // Fallback if migration 0007 has not been applied yet
        const { error: deleteErr } = await supabase
          .from("messages")
          .delete()
          .eq("tenant_id", tenantId)
          .eq("conversation_id", conversationId)
          .eq("id", messageId)
          .eq("sender_id", user.id);
        if (deleteErr) throw deleteErr;
      }

      return NextResponse.json(
        {
          data: {
            deleted: true,
            unsent: true,
            unsent_at: unsentAt,
            scope: "everyone",
          },
        },
        { status: 200 }
      );
    }

    // Non-senders can only delete/hide the message on their own side.
    const { error: hideErr } = await supabase.from("message_hides").upsert(
      {
        user_id: user.id,
        tenant_id: tenantId,
        message_id: messageId,
      },
      { onConflict: "user_id,message_id" }
    );

    if (hideErr && !isMissingSchemaError(hideErr)) {
      throw hideErr;
    }

    return NextResponse.json(
      {
        data: {
          deleted: true,
          scope: "self",
          persisted: hideErr ? "local" : "db",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
