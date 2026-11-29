import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { ChatSkeleton } from "@/components/shared/page-skeletons";
import {
  ChatClient,
  type ChatMessage,
} from "@/features/messaging/components/chat-client";
import type { Conversation, Message } from "@/types/database";

async function ConversationsLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, user } =
    await requirePageTenantMember(tenantId);

  const [{ data: conversation }, { data: memberships }] = await Promise.all([
    supabase
      .from("conversations")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("memberships")
      .select("user_id, profile:profiles(full_name, email)")
      .eq("tenant_id", tenantId),
  ]);

  if (!conversation) {
    return (
      <div className="text-sm text-muted-foreground">
        No conversation channel found for this organization.
      </div>
    );
  }

  const senderNames: Record<string, string> = {};
  for (const m of memberships ?? []) {
    const profile = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    senderNames[m.user_id] =
      profile?.full_name?.trim() || profile?.email || m.user_id.slice(0, 8);
  }

  const [{ data: rawMessages }, { data: hiddenRows }] = await Promise.all([
    supabase
      .from("messages")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("message_hides")
      .select("message_id")
      .eq("tenant_id", tenantId)
      .eq("user_id", user.id),
  ]);

  const hiddenIds = new Set(
    (hiddenRows ?? []).map((row) => row.message_id as string)
  );

  const initialMessages: ChatMessage[] = ((rawMessages ?? []) as Message[])
    .filter((msg) => !hiddenIds.has(msg.id))
    .map((msg) => ({
      ...msg,
      senderName: senderNames[msg.sender_id] ?? msg.sender_id.slice(0, 8),
    }));

  return (
    <ChatClient
      tenantId={tenantId}
      tenantStatus={tenant.status}
      conversation={conversation as Conversation}
      currentUserId={user.id}
      memberCount={memberships?.length ?? 0}
      initialMessages={initialMessages}
      senderNames={senderNames}
    />
  );
}

export default function ConversationsPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <ConversationsLoader params={params} />
    </Suspense>
  );
}
