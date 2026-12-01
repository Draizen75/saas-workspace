# Privacy & Data Protection Architecture (Draft for Review)

> **Notice:** This document describes the implemented privacy boundaries, data flows, and retention behavior of **SaaS Workspace**. It is a technical reference and draft privacy notice for review—not a legally certified compliance policy.

---

## 1. Information Collected & Why

| Data Category | Examples | Purpose |
|---|---|---|
| **Account & Identity** | `auth.users` email, `profiles.full_name`, `avatar_url` | Authentication, attribution on tasks/messages/activity, and member roster display |
| **Organization & Role Data** | `tenants` (`name`, `slug`, `plan`), `memberships` (`role_id`) | Multi-tenant workspace isolation and per-workspace RBAC (`admin` vs `member`) |
| **Workspace Content** | `projects`, `tasks`, `completion_note`, `proof_url`, `messages` | Core project tracking, deliverable verification, and `#general` team collaboration |
| **Invitations** | `tenant_invitations` (`email`, `role_name`, `token_hash`, `expires_at`) | Onboarding new/unregistered teammates via single-use hashed invite tokens |
| **Billing & Manual Payments** | `payment_requests` (`reference_number`, `proof_url`, `notes`, `status`) | Manual QRPh/GCash/Maya upgrade verification by Platform Super Admins |
| **Audit & Notifications** | `activity_logs`, `notifications` | Real-time workspace audit trail and targeted in-app alerts |

---

## 2. Profile & Role Visibility Boundaries

- **Shared-Tenant Collaboration (`profiles_select_own_or_shared_tenant`)**:
  - Authenticated users can read their own profile and the `id`, `email`, `full_name`, and `avatar_url` of teammates who share at least one organization (`memberships`).
  - **Intentional rationale**: Teammates need display names and emails to identify task assignees, chat senders, and workspace roster members.
  - Users who do not share any organization cannot read each other's profiles.
- **Organization Admins (`admin`)**:
  - View member rosters, pending/accepted invitations, projects, tasks, and billing requests for **their own tenant only**.
- **Platform Super Admins (`super_admin`)**:
  - View tenant metadata, aggregate counts (`platform_get_tenant_metrics`), global user directory, and `payment_requests` for governance and manual payment review.
  - Do **not** have blanket `SELECT` access to private tenant `projects`, `tasks`, or `messages` unless they are an actual member of that tenant.

---

## 3. Data Retention, Correction & Account Deletion

- **Data Correction**: Users can update their `full_name` in `/workspace/profile`. Organization Admins can edit project/task/workspace details.
- **Account Deletion (`DELETE /api/profile/account` → `delete_my_account()`)**:
  - Requires active authentication and explicit `"DELETE"` confirmation.
  - Guarded against leaving organizations with other members without an administrator (sole admins must transfer admin ownership first).
  - Deletes the user's `auth.users` row, cascading `profiles`, `memberships`, `platform_roles`, `notifications`, `message_hides`, and `messages`.
  - **Retained Audit References**: Shared historical records (`projects.created_by`, `tasks.created_by`, `tasks.completed_by`, `activity_logs.actor_id`, `tenant_invitations.invited_by`) set the user reference to `NULL` (`ON DELETE SET NULL`) rather than deleting the organization's project/audit history.
  - **Note on Existing Sessions**: Calling `supabase.auth.signOut()` clears the current browser session cookies; existing JWTs issued to other devices remain valid until their short-lived JWT expiry (standard stateless JWT behavior).

---

## 4. Third-Party Services

- **Supabase (Auth, PostgreSQL, Realtime)**: Stores all application data and processes authentication JWTs and WebSocket subscriptions.
- **Upstash Redis (Optional)**: If configured via `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`, stores temporary rate-limit counters (`rl:<key>`) with automatic TTL expiration.
