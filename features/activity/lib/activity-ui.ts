import type { ActivityAction } from "@/types/database";

const STATUS_LABELS: Record<string, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

export function formatStatusLabel(status: unknown): string | null {
  if (typeof status !== "string") return null;
  return STATUS_LABELS[status] ?? status.replace("_", " ");
}

export function actionLabel(
  action: ActivityAction,
  metadata?: Record<string, unknown>
): string {
  switch (action) {
    case "created":
      return "created";
    case "status_changed": {
      const next = formatStatusLabel(metadata?.status);
      if (next === "Done") return "completed";
      if (next) return `moved to ${next}:`;
      return "updated status on";
    }
    case "deleted":
      return "deleted";
    default:
      return "updated";
  }
}

export function actionBadgeLabel(
  action: ActivityAction,
  metadata?: Record<string, unknown>
): string {
  if (action === "status_changed") {
    const prev = formatStatusLabel(metadata?.previous_status);
    const next = formatStatusLabel(metadata?.status);
    if (prev && next) return `${prev} → ${next}`;
    if (next) return `→ ${next}`;
  }
  return action.replace("_", " ");
}

export function actionBadgeVariant(
  action: ActivityAction,
  metadata?: Record<string, unknown>
): "success" | "destructive" | "warning" | "secondary" {
  switch (action) {
    case "created":
      return "success";
    case "deleted":
      return "destructive";
    case "status_changed": {
      if (metadata?.status === "done") return "success";
      return "warning";
    }
    default:
      return "secondary";
  }
}
