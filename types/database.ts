export type TenantStatus = "active" | "suspended";
export type SubscriptionPlan = "free" | "pro";
export type PaymentRequestStatus = "pending" | "approved" | "rejected";
export type OrganizationRole = "admin" | "member";
export type PlatformRole = "super_admin";
export type ProjectStatus = "active" | "archived";
export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  plan?: SubscriptionPlan;
  plan_started_at?: string | null;
  plan_expires_at?: string | null;
  plan_updated_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentRequest {
  id: string;
  tenant_id: string;
  submitted_by: string | null;
  requested_plan: "pro";
  amount_label: string;
  payment_method: string;
  reference_number: string;
  proof_url: string | null;
  notes: string;
  status: PaymentRequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

export interface PlatformBillingSettings {
  id: number;
  pro_price_label: string;
  account_name: string;
  account_number: string;
  qr_image_url: string | null;
  instructions: string;
  enabled_methods: string[];
  updated_at: string;
}

export interface Role {
  id: number;
  name: OrganizationRole;
  description: string;
}

export interface PlatformRoleRecord {
  user_id: string;
  role: PlatformRole;
  created_at: string;
}

export interface Membership {
  id: string;
  tenant_id: string;
  user_id: string;
  role_id: number;
  created_at: string;
}

export interface Project {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  tenant_id: string;
  project_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_to: string | null;
  created_by: string | null;
  due_date: string | null;
  completion_note?: string | null;
  proof_url?: string | null;
  completed_at?: string | null;
  completed_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  tenant_id: string;
  name: string;
  created_at: string;
}

export interface Message {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  ciphertext?: string | null;
  iv?: string | null;
  auth_tag?: string | null;
  key_version?: number | null;
  unsent_at?: string | null;
  created_at: string;
}

export type ActivityEntityType = "project" | "task";
export type ActivityAction = "created" | "updated" | "status_changed" | "deleted";

export interface ActivityLog {
  id: string;
  tenant_id: string;
  actor_id: string | null;
  entity_type: ActivityEntityType;
  entity_id: string;
  entity_title: string;
  action: ActivityAction;
  metadata: Record<string, unknown>;
  created_at: string;
}

export type NotificationType =
  | "task_assigned"
  | "task_updated"
  | "project_created"
  | "project_updated"
  | "member_added";

export interface AppNotification {
  id: string;
  tenant_id: string;
  user_id: string;
  actor_id: string | null;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}
