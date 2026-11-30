import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  PlatformBillingSettings,
  SubscriptionPlan,
  Tenant,
} from "@/types/database";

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
    priceLabel: "₱0 / month",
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
    priceLabel: "₱999 / month",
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

export type ManualPaymentMethod =
  | "gcash"
  | "maya"
  | "bank_qrph"
  | "other_ewallet";

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  gcash: "GCash",
  maya: "Maya",
  bank_qrph: "Bank Transfer (QRPh)",
  other_ewallet: "Other E-Wallet",
  qr_transfer: "QR Transfer",
};

export function getPaymentMethodLabel(method: string): string {
  return PAYMENT_METHOD_LABELS[method] ?? "QR Transfer";
}

export const DEFAULT_PLATFORM_BILLING_SETTINGS: PlatformBillingSettings = {
  id: 1,
  pro_price_label: "₱999.00",
  account_name: "SaaS Workspace",
  account_number: "",
  qr_image_url: null,
  instructions:
    "Scan the QR code to send your payment, then submit your reference number for verification.",
  enabled_methods: ["gcash", "maya", "bank_qrph", "other_ewallet"],
  updated_at: "",
};

export async function getPlatformBillingSettings(
  supabase: SupabaseClient
): Promise<PlatformBillingSettings> {
  const { data, error } = await supabase
    .from("platform_billing_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_PLATFORM_BILLING_SETTINGS;
  }

  return {
    ...DEFAULT_PLATFORM_BILLING_SETTINGS,
    ...(data as PlatformBillingSettings),
  };
}
