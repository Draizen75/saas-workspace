import type { SupabaseClient } from "@supabase/supabase-js";

export interface PlatformAuditLogInput {
  actorId: string;
  actorEmail?: string | null;
  action: string;
  targetType:
    | "tenant"
    | "user"
    | "membership"
    | "project"
    | "task"
    | "payment_request"
    | "billing_settings";
  targetId?: string | null;
  targetLabel?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Best-effort immutable audit log writer for Platform Console actions.
 * Never throws so primary operations are not blocked if the audit table
 * has not been migrated yet.
 */
export async function recordPlatformAuditLog(
  supabase: SupabaseClient,
  input: PlatformAuditLogInput
): Promise<void> {
  try {
    await supabase.from("platform_audit_logs").insert({
      actor_id: input.actorId,
      actor_email: input.actorEmail ?? "",
      action: input.action,
      target_type: input.targetType,
      target_id: input.targetId ?? null,
      target_label: input.targetLabel ?? "",
      metadata: input.metadata ?? {},
    });
  } catch {
    // Best-effort logging; never fail the primary super_admin operation.
  }
}
