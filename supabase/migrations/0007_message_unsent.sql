-- =============================================================================
-- Migration: 0007_message_unsent.sql
-- Description:
--   Adds `unsent_at` to `public.messages` and allows the original sender to
--   mark their own message as unsent (updating `unsent_at` and clearing text)
--   while broadcasting the UPDATE over Supabase Realtime.
-- =============================================================================

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS unsent_at timestamptz;

GRANT UPDATE ON public.messages TO authenticated;

CREATE POLICY "messages_update_unsent_sender_only"
  ON public.messages FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_active(tenant_id)
    AND sender_id = auth.uid()
  )
  WITH CHECK (
    public.is_tenant_active(tenant_id)
    AND sender_id = auth.uid()
  );
