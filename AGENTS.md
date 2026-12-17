<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# SaaS Workspace — Engineering & UI Guidelines

Follow these project standards automatically on every task without needing repeated prompts.

## 1. Architecture & Multi-Tenant Security
- **Strict Tenant Isolation**: Every tenant-owned query, mutation, and Realtime subscription must be scoped by `tenantId` (`tenant_id`) and backed by PostgreSQL Row-Level Security (RLS) and composite foreign keys.
- **Server-Verified Auth**: Never trust client-supplied user IDs or `getSession()` alone. Route Handlers and Server Components must verify sessions via `getAuthenticatedUser()` / `supabase.auth.getUser()` and enforce per-tenant RBAC (`admin` vs `member`) or platform `super_admin` checks.
- **Validation & Safe Errors**: Validate all request params and bodies with Zod (`lib/validation/`) and map errors through centralized `AppError` / Postgres error handlers (`lib/errors/app-error.ts`, including shared `isMissingSchemaError()`) without leaking internal stack traces or raw SQL errors.
- **Next.js 16 Dynamic Rendering**: Call `await connection()` before request-bound auth/cookie reads in Server Components and Route Handlers when Cache Components / PPR is enabled, and rethrow `HANGING_PROMISE_REJECTION` in `handleApiError()` so prerender signals are not logged as `500`s.
- **Envelope Encryption & Secret Hygiene**: Tenant messages use AES-256-GCM server-side envelope encryption (`lib/security/encryption.ts`) with per-tenant wrapped DEKs (`tenant_encryption_keys`). Never prefix server-only secrets (`MESSAGE_ENCRYPTION_KEY`, `INVITE_TOKEN_SECRET`, `UPSTASH_REDIS_REST_TOKEN`) with `NEXT_PUBLIC_`.
- **Platform Audit Trail**: Record all `super_admin` mutations via `recordPlatformAuditLog()` (`lib/platform/audit.ts`) into immutable `platform_audit_logs`.

## 2. Frontend Performance & Component Hygiene
- **Zero Duplicated UI & Helpers**: Reuse existing primitives in `components/ui/`, shared components in `components/shared/` (`ActionMenu`, `StatCard`, `SearchInput`, `PaginationControls`, `ConfirmDialog`, `ModalDialog`, `BrandLogo`, `ThemeToggle`, `ThemeProvider`, `ToastProvider`), and `apiRequest()` (`lib/http/client.ts`) for client `fetch` calls. Split multi-section pages into focused card/modal sub-components (Single Responsibility).
- **Base UI `Select` & `SelectValue`**: Always use `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, and `SelectItem` from `components/ui/select.tsx` (never native `<select>`), and always pass explicit human-readable text inside `<SelectValue>{label}</SelectValue>` so raw values or UUIDs never render.
- **List, Row & Modal UX**: Make list rows clickable to inspect (`role="link"` or `role="button"` with keyboard support), group row actions into `<ActionMenu />` (`components/shared/action-menu.tsx`, with `overflow-visible` on the parent `Card` so menus don't clip), and use a dedicated detail page or modal dialog instead of inline row expansion.
- **Platform Console (`super_admin`) Scope**: `super_admin` has monitoring and emergency intervention access across tenant memberships, projects, and tasks (via `requireSuperAdmin()` + `is_super_admin()` RLS). Exclude the signed-in `super_admin`'s own `(You)` account from `/platform/users` lists and exclude `super_admin`s from `Unassigned` customer metrics.
- **Accurate Loading Skeletons**: Every route (`loading.tsx` / Suspense fallback) must mirror the exact layout structure (header, grid columns, cards, table rows) of its target page.
- **Optimistic & Realtime UI**: Apply optimistic state updates with automatic rollback on failure and clean up Supabase Realtime channels on unmount.
- **React 19 Hook Safety**: Avoid synchronous `setState` calls inside `useEffect` bodies (`react-hooks/set-state-in-effect`); prefer derived state, event handlers, or callback/animation-frame updates.

## 3. Branding, Theme & Flicker Prevention
- **App Icons & Brand Mark**: Use `<BrandLogo />` (`components/shared/brand-logo.tsx`, backed by `public/logo-icon.png`) for brand marks in UI headers, footers, and auth pages. Keep `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, and `app/opengraph-image.png` synchronized.
- **Flicker-Free Theme & Accent**: Preserve the blocking `themeInitScript` in `app/layout.tsx` (`<head>`) and `[data-accent]` / `.dark` tokens in `app/globals.css` so dark/light mode and accent colors (`indigo`, `blue`, `emerald`, `rose`) never flash on page refresh.

## 4. Mobile, Tablet & Desktop Responsiveness
- **Mobile-First (`320px+`)**: Design all layouts, navbars, forms, interactive previews, and simulators to fit `320px` viewports with zero horizontal overflow.
- **Breakpoints**: Use `sm:` (`640px+`) for tablet and `lg:` (`1024px+`) for desktop grids, collapsing multi-column cards to 1-2 columns cleanly on smaller screens.
- **Flex & Text Safety**: Add `min-w-0` and `truncate` on flex children with dynamic text, stack primary action buttons full-width (`w-full sm:w-auto`) on mobile, and respect `@media (prefers-reduced-motion: reduce)` for all animations.

## 5. Verification & Git Workflow
- **Required Checks**: Run and pass `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` after changes before finishing.
- **Git Safety**: Never run `git push` automatically unless explicitly requested by the user.
