-- =============================================================================
-- Migration: 0004_realtime_messaging.sql
-- Description: Enables Supabase Realtime for `public.messages` and configures
-- private channel authorization via RLS on `realtime.messages`.
-- =============================================================================

-- 1. Add `public.messages` to the `supabase_realtime` publication (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
  END IF;
END
$$;

-- 2. Authorize private Realtime channels scoped to `tenant:<tenant_uuid>`
-- Note: Supabase manages `realtime.messages` ownership (`supabase_realtime_admin`)
-- and enables RLS on it by default, so we do NOT run ALTER TABLE ... ENABLE ROW LEVEL SECURITY.
-- If the project role lacks ownership to create policies on `realtime.messages`,
-- `postgres_changes` on `public.messages` still enforces our `public.messages` RLS policies.
DO $$
BEGIN
  IF to_regclass('realtime.messages') IS NOT NULL THEN
    BEGIN
      DROP POLICY IF EXISTS "realtime_tenant_channel_select" ON realtime.messages;
      CREATE POLICY "realtime_tenant_channel_select"
        ON realtime.messages
        FOR SELECT
        TO authenticated
        USING (
          realtime.topic() ~ '^tenant:[0-9a-fA-F-]{36}$'
          AND public.is_tenant_member(split_part(realtime.topic(), ':', 2)::uuid)
        );

      DROP POLICY IF EXISTS "realtime_tenant_channel_insert" ON realtime.messages;
      CREATE POLICY "realtime_tenant_channel_insert"
        ON realtime.messages
        FOR INSERT
        TO authenticated
        WITH CHECK (
          realtime.topic() ~ '^tenant:[0-9a-fA-F-]{36}$'
          AND public.is_tenant_member(split_part(realtime.topic(), ':', 2)::uuid)
          AND public.is_tenant_active(split_part(realtime.topic(), ':', 2)::uuid)
        );
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'Skipping realtime.messages policies (managed by supabase_realtime_admin); public.messages RLS still enforces postgres_changes.';
    END;
  END IF;
END
$$;
