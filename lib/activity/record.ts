import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActivityAction,
  ActivityEntityType,
  NotificationType,
} from "@/types/database";

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return code === "42P01" || code === "PGRST205";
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
    const { error } = await supabase.from("activity_logs").insert({
      tenant_id: input.tenantId,
      actor_id: input.actorId,
      entity_type: input.entityType,
      entity_id: input.entityId,
      entity_title: input.entityTitle,
      action: input.action,
      metadata: input.metadata ?? {},
    });

    if (error && !isMissingTableError(error)) {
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
    const rows = uniqueRecipients.map((userId) => ({
      tenant_id: input.tenantId,
      user_id: userId,
      actor_id: input.actorId,
      type: input.type,
      title: input.title,
      body: input.body ?? "",
      link: input.link ?? null,
    }));

    const { error } = await supabase.from("notifications").insert(rows);
    if (error && !isMissingTableError(error)) {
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
      .eq("role.name", "admin")
      .neq("user_id", excludeUserId);

    if (error) return [];
    return (data ?? []).map((row) => row.user_id as string);
  } catch {
    return [];
  }
}
