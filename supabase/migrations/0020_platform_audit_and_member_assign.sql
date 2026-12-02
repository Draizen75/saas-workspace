-- =============================================================================
-- 0020_platform_audit_and_member_assign.sql
-- 1. Allows super_admin to assign/add users to any organization.
-- 2. Creates immutable platform_audit_logs for super_admin accountability.
-- =============================================================================

-- 1. Memberships INSERT policy for super_admin
DROP POLICY IF EXISTS "memberships_insert_super_admin" ON public.memberships;
CREATE POLICY "memberships_insert_super_admin"
  ON public.memberships FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

-- 2. Immutable Platform Audit Logs
CREATE TABLE IF NOT EXISTS public.platform_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email text NOT NULL DEFAULT '',
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  target_label text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_audit_logs_created_at
  ON public.platform_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_audit_logs_target
  ON public.platform_audit_logs (target_type, target_id);

ALTER TABLE public.platform_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_audit_logs_select_super_admin" ON public.platform_audit_logs;
CREATE POLICY "platform_audit_logs_select_super_admin"
  ON public.platform_audit_logs FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "platform_audit_logs_insert_super_admin" ON public.platform_audit_logs;
CREATE POLICY "platform_audit_logs_insert_super_admin"
  ON public.platform_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

GRANT SELECT, INSERT ON public.platform_audit_logs TO authenticated;
