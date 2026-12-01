import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityAction,
  ActivityEntityType,
  NotificationType,
} from "@/types/database";

function isMissingRpcError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return code === "42883" || code === "PGRST202" || code === "42P01";
}

export async function recordActivity(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    actorId: string;
    entityType: ActivityEntityType;
    entityId: string;
    entityTitle: string;
    action: ActivityAction;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    const { error } = await supabase.rpc("log_tenant_activity", {
      p_tenant_id: input.tenantId,
      p_entity_type: input.entityType,
      p_entity_id: input.entityId,
      p_entity_title: input.entityTitle,
      p_action: input.action,
      p_metadata: input.metadata ?? {},
    });

    if (error && !isMissingRpcError(error)) {
      console.error("Failed to record activity:", error);
    }
  } catch (err) {
    console.error("Unexpected activity logging error:", err);
  }
}

export async function sendTargetedNotifications(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    actorId: string;
    recipientIds: Array<string | null | undefined>;
    type: NotificationType;
    title: string;
    body?: string;
    link?: string | null;
  }
): Promise<void> {
  const uniqueRecipients = [
    ...new Set(
      input.recipientIds.filter(
        (id): id is string => Boolean(id) && id !== input.actorId
      )
    ),
  ];

  if (uniqueRecipients.length === 0) return;

  try {
    const { error } = await supabase.rpc("create_tenant_notification", {
      p_tenant_id: input.tenantId,
      p_recipient_ids: uniqueRecipients,
      p_type: input.type,
      p_title: input.title,
      p_body: input.body ?? "",
      p_link: input.link ?? null,
    });

    if (error && !isMissingRpcError(error)) {
      console.error("Failed to send notifications:", error);
    }
  } catch (err) {
    console.error("Unexpected notification error:", err);
  }
}

export async function getOtherAdminIds(
  supabase: SupabaseClient,
  tenantId: string,
  excludeUserId: string
): Promise<string[]> {
  try {
    const { data, error } = await supabase
      .from("memberships")
      .select("user_id, role:roles!inner(name)")
      .eq("tenant_id", tenantId)
      .eq("roles.name", "admin");

    if (error || !data) return [];
    return data
      .map((row) => row.user_id as string)
      .filter((id) => id !== excludeUserId);
  } catch {
    return [];
  }
}
