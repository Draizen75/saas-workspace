-- =============================================================================
-- Migration: 0008_realtime_activity_notifications.sql
-- Description:
--   1. Enables Supabase Realtime for `public.projects` and `public.tasks`
--      so project/task additions, updates, and deletions sync live.
--   2. Adds `public.activity_logs` for tenant-wide audit/activity monitoring.
--   3. Adds `public.notifications` for targeted, per-user notifications
--      (e.g. task assigned, task status changed, project created, member added).
-- =============================================================================

-- 1. Activity Logs (tenant-wide audit stream)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type text NOT NULL CHECK (entity_type IN ('project', 'task')),
  entity_id uuid NOT NULL,
  entity_title text NOT NULL DEFAULT '',
  action text NOT NULL CHECK (action IN ('created', 'updated', 'status_changed', 'deleted')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_tenant_created
  ON public.activity_logs(tenant_id, created_at DESC);

GRANT SELECT, INSERT ON public.activity_logs TO authenticated;

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "activity_logs_select_tenant_member"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "activity_logs_insert_tenant_member"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id)
    AND public.is_tenant_active(tenant_id)
    AND actor_id = auth.uid()
  );

-- 2. Targeted Notifications (per-recipient)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (
    type IN ('task_assigned', 'task_updated', 'project_created', 'project_updated', 'member_added')
  ),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Enforces that notifications can only target members of the same tenant
  CONSTRAINT notifications_recipient_same_tenant_fkey
    FOREIGN KEY (tenant_id, user_id)
    REFERENCES public.memberships(tenant_id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_tenant_created
  ON public.notifications(user_id, tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, read_at)
  WHERE read_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_tenant_member(tenant_id)
  );

CREATE POLICY "notifications_insert_tenant_member"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id)
    AND public.is_tenant_active(tenant_id)
    AND actor_id = auth.uid()
  );

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- 3. Add tables to `supabase_realtime` publication (idempotent)
DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['projects', 'tasks', 'activity_logs', 'notifications']
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END
$$;
