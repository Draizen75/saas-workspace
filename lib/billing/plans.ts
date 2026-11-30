import type { SubscriptionPlan, Tenant } from "@/types/database";

export interface PlanLimits {
  id: SubscriptionPlan;
  label: string;
  priceLabel: string;
  maxMembers: number | null;
  maxProjects: number | null;
  maxTasksPerProject: number | null;
  features: string[];
}

export const PLAN_CONFIG: Record<SubscriptionPlan, PlanLimits> = {
  free: {
    id: "free",
    label: "Free",
    priceLabel: "$0 / month",
    maxMembers: 5,
    maxProjects: 3,
    maxTasksPerProject: 25,
    features: [
      "Up to 5 workspace members",
      "Up to 3 active projects",
      "Up to 25 tasks per project",
      "#general real-time team chat",
    ],
  },
  pro: {
    id: "pro",
    label: "Pro",
    priceLabel: "$19 / month",
    maxMembers: null,
    maxProjects: null,
    maxTasksPerProject: null,
    features: [
      "Unlimited workspace members & invites",
      "Unlimited projects & tasks",
      "Verified task completion proof & full audit history",
      "Priority workspace governance",
    ],
  },
};

export function getTenantPlan(
  tenant?: Pick<Tenant, "plan" | "plan_expires_at"> | null
): SubscriptionPlan {
  if (tenant?.plan !== "pro") return "free";
  if (
    tenant.plan_expires_at &&
    new Date(tenant.plan_expires_at).getTime() <= Date.now()
  ) {
    return "free";
  }
  return "pro";
}
