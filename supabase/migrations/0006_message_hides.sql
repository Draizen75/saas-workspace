-- =============================================================================
-- Migration: 0006_message_hides.sql
-- Description:
--   1. Restricts hard deletion of messages strictly to the original sender
--      (admins can no longer delete other users' messages for everyone).
--   2. Adds `public.message_hides` so any member can delete/hide another user's
--      message on their own side only without affecting the sender or others.
-- =============================================================================

-- 1. Replace sender-or-admin delete policy with sender-only delete policy
DROP POLICY IF EXISTS "messages_delete_sender_or_admin" ON public.messages;

CREATE POLICY "messages_delete_sender_only"
  ON public.messages FOR DELETE
  TO authenticated
  USING (
    public.is_tenant_active(tenant_id)
    AND sender_id = auth.uid()
  );

-- 2. Per-user hidden messages ("delete for me")
CREATE TABLE IF NOT EXISTS public.message_hides (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, message_id)
);

CREATE INDEX IF NOT EXISTS idx_message_hides_user_tenant
  ON public.message_hides(user_id, tenant_id);

GRANT SELECT, INSERT, DELETE ON public.message_hides TO authenticated;

ALTER TABLE public.message_hides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "message_hides_select_own"
  ON public.message_hides FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_tenant_member(tenant_id)
  );

CREATE POLICY "message_hides_insert_own"
  ON public.message_hides FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_tenant_member(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

CREATE POLICY "message_hides_delete_own"
  ON public.message_hides FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());
