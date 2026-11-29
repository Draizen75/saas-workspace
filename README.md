# SaaS Workspace

A multi-tenant project management and team collaboration SaaS application built with **Next.js 16 (App Router)**, **TypeScript**, **Supabase (Auth, PostgreSQL, Row Level Security, Realtime)**, **Tailwind CSS 4**, and **shadcn/ui (Base UI)**.

---

## Goal, Objectives & Problem Solved

### Problem Statement
Small organizations and distributed teams often rely on disconnected tools for tracking projects, assigning tasks, managing team roles, and communicating internally—or risk data leaks when multiple organizations share a single application database without strict tenant boundaries.

### Project Goal
Provide a unified, lightweight, production-minded SaaS platform where multiple organizations can manage their teams, projects, tasks, and internal conversations in one application while guaranteeing **strict tenant-level data isolation** at both the API and PostgreSQL layers.

### Key Objectives
1. **Strict Multi-Tenancy:** Ensure every organization's projects, tasks, memberships, and messages are isolated via PostgreSQL Row Level Security (RLS), composite foreign keys, and server-side membership checks.
2. **Role-Based Access Control (RBAC):** Support per-organization `admin` and `member` roles (allowing a user to hold different roles across different organizations) alongside a separate platform-wide `super_admin` role.
3. **Relational Data Integrity:** Prevent cross-tenant references (such as linking a task to another tenant's project or assigning a task to a non-member) directly at the PostgreSQL schema level.
4. **Secure Backend APIs:** Validate all inputs with Zod, authenticate every request against Supabase Auth, enforce backend authorization, and return consistent HTTP status codes without leaking internal database errors.
5. **Realtime Collaboration:** Deliver live, persisted organization messaging using Supabase Realtime (`postgres_changes`) scoped to authorized tenant members.

---

## Table of Contents

1. [Goal, Objectives & Problem Solved](#goal-objectives--problem-solved)
2. [System Architecture](#system-architecture)
3. [Tech Stack & Key Decisions](#tech-stack--key-decisions)
4. [Database Schema & ERD](#database-schema--erd)
5. [Multi-Tenancy, RLS & Cross-Tenant Integrity](#multi-tenancy-rls--cross-tenant-integrity)
6. [Roles & Permissions](#roles--permissions)
7. [API Reference](#api-reference)
8. [Environment Variables](#environment-variables)
9. [Database Migrations & Seeding](#database-migrations--seeding)
10. [Running Locally](#running-locally)
11. [Testing](#testing)
12. [AI Assistance Disclosure](#ai-assistance-disclosure)

---

## System Architecture

SaaS Workspace enforces **defense-in-depth** across three independent layers:

1. **Next.js 16 Proxy (`proxy.ts`)**: Refreshes Supabase Auth session cookies on page navigations and performs optimistic redirects for unauthenticated users. API routes (`/api/*`) are excluded so they always return proper JSON `401` responses.
2. **Backend Route Handlers & Authorization Helpers (`lib/auth/`, `lib/authorization/`)**:
   - Every protected API route validates the user's JWT with Supabase Auth (`supabase.auth.getUser()`, never trusting unverified cookie payloads).
   - Path parameters and JSON payloads are validated with **Zod** (`lib/validation/schemas.ts`).
   - Tenant membership and organization roles (`admin` vs `member`) are resolved from the `memberships` table via `requireTenantMember()` / `requireTenantAdmin()`. Platform-level `super_admin` access is resolved separately from `platform_roles` via `requireSuperAdmin()`.
3. **PostgreSQL Row Level Security (RLS) & Composite Foreign Keys**:
   - All database queries run through the user-scoped Supabase client (using the publishable key + user session cookies), never bypassing RLS with a service-role key.
   - Composite foreign keys prevent cross-tenant relationships even at the PostgreSQL constraint level.

---

## Tech Stack & Key Decisions

| Layer | Technology | Rationale |
|---|---|---|
| Framework | Next.js 16.4.6 (App Router) | Server Components, Route Handlers, `proxy.ts`, Cache Components (`<Suspense>` boundaries) |
| Language | TypeScript 5 (strict) | End-to-end type safety across DB types, validation, and UI |
| UI & Styling | React 19, Tailwind CSS 4, shadcn Base UI | Accessible, minimal, responsive SaaS interface |
| Auth & Database | Supabase Auth + PostgreSQL | Managed JWT auth paired directly with PostgreSQL RLS |
| Realtime | Supabase Realtime (`postgres_changes`) | Live organization `#general` messaging backed by persisted PostgreSQL rows |
| Validation | Zod 4 + React Hook Form | Shared runtime validation on both forms and API endpoints |
| Testing | Node.js built-in test runner (`node:test`) | Zero-dependency unit and live RLS security tests |

**Why no Prisma ORM?**
Prisma connects directly to PostgreSQL over a single privileged connection string that typically bypasses RLS. Using `@supabase/ssr` and `@supabase/supabase-js` with the authenticated user's JWT ensures every query is evaluated against PostgreSQL RLS policies using `auth.uid()`, keeping the security model transparent and auditable.

---

## Database Schema & ERD

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1"
    PROFILES ||--o| PLATFORM_ROLES : "optional super_admin"
    PROFILES ||--o{ MEMBERSHIPS : "joins"
    TENANTS ||--o{ MEMBERSHIPS : "has"
    ROLES ||--o{ MEMBERSHIPS : "assigns"
    TENANTS ||--o{ PROJECTS : "owns"
    TENANTS ||--o{ TASKS : "scopes"
    PROJECTS ||--o{ TASKS : "contains"
    TENANTS ||--|| CONVERSATIONS : "has #general"
    CONVERSATIONS ||--o{ MESSAGES : "contains"

    PROFILES {
        uuid id PK
        text email
        text full_name
        text avatar_url
    }
    TENANTS {
        uuid id PK
        text name
        text slug UK
        text status
    }
    ROLES {
        smallint id PK
        text name UK
    }
    PLATFORM_ROLES {
        uuid user_id PK
        text role
    }
    MEMBERSHIPS {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        smallint role_id FK
    }
    PROJECTS {
        uuid id PK
        uuid tenant_id FK
        text name
        text status
        uuid created_by FK
    }
    TASKS {
        uuid id PK
        uuid tenant_id FK
        uuid project_id FK
        text title
        text status
        text priority
        uuid assigned_to FK
    }
    CONVERSATIONS {
        uuid id PK
        uuid tenant_id UK
        text name
    }
    MESSAGES {
        uuid id PK
        uuid tenant_id FK
        uuid conversation_id FK
        uuid sender_id FK
        text content
    }
```

---

## Multi-Tenancy, RLS & Cross-Tenant Integrity

- **Composite Foreign Keys:**
  - `tasks (tenant_id, project_id)` references `projects (tenant_id, id)` — prevents linking a task to another tenant's project.
  - `tasks (tenant_id, assigned_to)` references `memberships (tenant_id, user_id)` — prevents assigning a task to a user outside the tenant (while allowing `NULL` via PostgreSQL `MATCH SIMPLE`).
  - `messages (tenant_id, conversation_id)` references `conversations (tenant_id, id)` and `messages (tenant_id, sender_id)` references `memberships (tenant_id, user_id)`.
- **`SECURITY DEFINER` RLS Helpers:**
  - `is_tenant_member(uuid)`, `is_tenant_admin(uuid)`, `is_tenant_active(uuid)`, and `is_super_admin()` are marked `SECURITY DEFINER SET search_path = public` to avoid infinite RLS recursion when policies query `memberships`.
- **Atomic RPCs:**
  - `create_tenant_with_admin(p_name, p_slug)` atomically creates a tenant and assigns the caller as its initial `admin`.
  - `add_tenant_member_by_email(p_tenant_id, p_email, p_role_name)` lets active tenant admins add existing registered users without exposing all `profiles` to client-side `SELECT` enumeration.

---

## Roles & Permissions

| Role | Scope | Permissions |
|---|---|---|
| **Super Admin** | Platform (`platform_roles`) | View all tenants, suspend or activate tenants via `/platform` and `/api/platform/tenants`. Cannot be self-assigned via public signup. |
| **Admin** | Organization (`memberships`) | Update organization settings, invite/remove members, change member roles (protected against removing/demoting the last admin), full CRUD on projects and tasks, participate in `#general` chat. |
| **Member** | Organization (`memberships`) | View organization, projects, tasks, and member roster; update `status` on tasks assigned to them; participate in `#general` chat. |

A user can belong to multiple organizations with a different role in each (e.g., `admin` in Organization A and `member` in Organization B).

---

## API Reference

All endpoints return `{ data }` on success and `{ error: { code, message, details? } }` on failure with standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`).

### Tenants & Members
- `GET /api/tenants` — List organizations the authenticated user belongs to
- `POST /api/tenants` — Create a new organization (caller becomes `admin`)
- `GET /api/tenants/[tenantId]` — Get organization details (member)
- `PATCH /api/tenants/[tenantId]` — Update organization `name` / `slug` (active admin)
- `GET /api/tenants/[tenantId]/members` — List organization members (member)
- `POST /api/tenants/[tenantId]/members` — Add registered user by email (active admin)
- `PATCH /api/tenants/[tenantId]/members/[userId]` — Update member role (active admin)
- `DELETE /api/tenants/[tenantId]/members/[userId]` — Remove member (active admin)

### Projects & Tasks
- `GET /api/tenants/[tenantId]/projects` — List projects (member)
- `POST /api/tenants/[tenantId]/projects` — Create project (active admin)
- `GET /api/tenants/[tenantId]/projects/[projectId]` — Get project (member)
- `PATCH /api/tenants/[tenantId]/projects/[projectId]` — Update project (active admin)
- `DELETE /api/tenants/[tenantId]/projects/[projectId]` — Delete project (active admin)
- `GET /api/tenants/[tenantId]/projects/[projectId]/tasks` — List project tasks (member)
- `POST /api/tenants/[tenantId]/projects/[projectId]/tasks` — Create task (active admin)
- `GET /api/tenants/[tenantId]/projects/[projectId]/tasks/[taskId]` — Get task (member)
- `PATCH /api/tenants/[tenantId]/projects/[projectId]/tasks/[taskId]` — Update task (active admin: all fields; assigned member: `status` only)
- `DELETE /api/tenants/[tenantId]/projects/[projectId]/tasks/[taskId]` — Delete task (active admin)

### Messaging & Platform Admin
- `GET /api/tenants/[tenantId]/conversations` — Get organization conversation channel (member)
- `GET /api/tenants/[tenantId]/conversations/[conversationId]/messages` — List messages (member)
- `POST /api/tenants/[tenantId]/conversations/[conversationId]/messages` — Send persisted message (active member)
- `GET /api/platform/tenants` — List all tenants with member counts (Super Admin only)
- `GET /api/platform/tenants/[tenantId]` — Inspect tenant details, aggregate metrics, and roster (Super Admin only)
- `PATCH /api/platform/tenants/[tenantId]` — Update tenant metadata or suspend/activate tenant (Super Admin only)
- `DELETE /api/platform/tenants/[tenantId]` — Delete tenant (Super Admin only)
- `GET /api/platform/users` — List global registered users and org counts (Super Admin only)
- `PATCH /api/platform/users/[userId]/role` — Grant or revoke `super_admin` privilege (Super Admin only)

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project credentials from **Supabase Dashboard → Project Settings → API Keys**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

Never commit `.env.local` or any service-role keys.

---

## Database Migrations & Seeding

Run the SQL files in order in your **Supabase Dashboard → SQL Editor**:

1. `supabase/migrations/0001_initial_schema.sql` — Tables, composite FKs, indexes, and triggers
2. `supabase/migrations/0002_rls_policies.sql` — RLS enablement, helper functions, and RBAC policies
3. `supabase/migrations/0003_member_invite_rpc.sql` — `add_tenant_member_by_email` RPC
4. `supabase/migrations/0004_realtime_messaging.sql` — Realtime publication & channel authorization
5. `supabase/migrations/0005_super_admin_operations.sql` — Super Admin tenant delete RLS, aggregate metrics RPC, and `super_admin` grant/revoke RPC
6. *(Optional)* `supabase/seed/seed.sql` — Idempotent seed data for roles and sample tenants

To promote a registered user to **Super Admin**, run the commented `INSERT INTO public.platform_roles` snippet in `supabase/seed/seed.sql` with their email address.

---

## Running Locally

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

Quality checks:

```powershell
npm run lint
npx tsc --noEmit
npm run build
```

---

## Testing

### Unit Tests (Validation & Error Mapping)
Runs offline using Node's built-in test runner:

```powershell
npm test
```

### Live Security & RLS Tenant Isolation Tests
Verifies unauthenticated access denial, Tenant A vs Tenant B isolation, and cross-tenant foreign-key rejection against your Supabase database:

```powershell
npm run test:security
```

To run the full two-tenant isolation suite inside `tests/security/rls-tenant-isolation.test.ts`, set `TEST_USER_A_EMAIL`, `TEST_USER_A_PASSWORD`, `TEST_USER_B_EMAIL`, and `TEST_USER_B_PASSWORD` in `.env.local` for two test accounts before running `npm run test:security`.

---

## AI Assistance Disclosure

In accordance with the assessment guidelines:
- **ChatGPT** was used for initial architecture planning, requirements analysis, and technical guidance.
- **Gemini Antigravity** was used for incremental implementation assistance across database migrations, Next.js 16 Route Handlers, React/shadcn UI components, test scaffolding, and documentation.
- All generated SQL, TypeScript, security policies, and tests were reviewed, verified locally (`npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test`, `npm run test:security`), and validated by me. I take full responsibility for the final architecture, security, correctness, and maintainability of the codebase.
