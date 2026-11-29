import type { ActivityAction } from "@/types/database";

export function actionLabel(action: ActivityAction): string {
  switch (action) {
    case "created":
      return "created";
    case "status_changed":
      return "updated status on";
    case "deleted":
      return "deleted";
    default:
      return "updated";
  }
}

export function actionBadgeVariant(
  action: ActivityAction
): "success" | "destructive" | "warning" | "secondary" {
  switch (action) {
    case "created":
      return "success";
    case "deleted":
      return "destructive";
    case "status_changed":
      return "warning";
    default:
      return "secondary";
  }
}
