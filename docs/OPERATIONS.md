# Operations, Security & Recovery Runbook

## 1. Content Security Policy (CSP)

Configured in [next.config.ts](../next.config.ts):
- `default-src 'self'`
- `script-src 'self' 'unsafe-inline'` — `'unsafe-inline'` is currently required for Next.js hydration scripts and the blocking `themeInitScript` in `app/layout.tsx` (which prevents dark/light/accent flicker). Avoid adding `'unsafe-eval'`.
- `style-src 'self' 'unsafe-inline'` — Required for Tailwind CSS / Next.js runtime styles.
- `connect-src 'self' https://*.supabase.co wss://*.supabase.co` — Scopes API calls and Supabase Realtime WebSockets.
- `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`.

---

## 2. Rate Limiting

Implemented in [lib/rate-limit/limiter.ts](../lib/rate-limit/limiter.ts) and enforced on:
- `POST /api/invitations/accept` (10 req / min / user)
- `POST /api/tenants/[tenantId]/invitations` (20 req / min / user)
- `POST /api/tenants/[tenantId]/billing/requests` (5 req / 5 min / tenant)
- `DELETE /api/profile/account` (5 req / 15 min / user)

**Multi-Instance Production Requirement:**
- When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, rate limits use atomic Redis `INCR` + `EXPIRE` across all serverless instances.
- Without Upstash env vars, the limiter falls back to a per-process in-memory `Map`, which is **not shared across multiple serverless instances**. Configure Upstash Redis before scaling to multi-instance production.

---

## 3. Logging & Monitoring

- Server errors pass through `handleApiError()` (`lib/errors/app-error.ts`), which maps `AppError` subclasses (`400`/`401`/`403`/`404`/`409`/`429`) and PostgreSQL error codes (`23505`, `23503`, `42501`, `P0001`, `P0002`) without returning stack traces or raw SQL details to clients.
- Never log raw invitation tokens, passwords, session cookies, or full `payment_requests` proof payloads.

---

## 4. Database Backups, Recovery & Migrations

> **Note:** Automated backups and Point-in-Time Recovery (PITR) depend on your Supabase project plan and must be verified in **Supabase Dashboard → Database → Backups**.

- **Backup & Retention**: Enable Supabase daily automated backups (and PITR for production workloads).
- **Restore Testing**: Periodically test restoring a backup into a staging Supabase project and verify RLS + `tests/security/rls-tenant-isolation.test.ts` pass against the restored instance.
- **Migration Strategy (Forward-Fix)**:
  - Never rewrite migrations that have already been applied to staging/production (`0001`–`0017`).
  - Always create a new ordered migration (e.g., `0018_...`) to fix or roll back schema/policy changes safely.
- **Secret Rotation**:
  - `INVITE_TOKEN_SECRET`: Rotate in `.env.local` / Vercel; note that rotating invalidates unaccepted pending invite links (admins can issue new links).
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `UPSTASH_REDIS_REST_TOKEN`: Rotate via Supabase / Upstash dashboards and redeploy.
