-- Add optional completion proof and audit fields to tasks
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS completion_note TEXT,
  ADD COLUMN IF NOT EXISTS proof_url TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.tasks
  DROP CONSTRAINT IF EXISTS tasks_proof_url_protocol_check;

ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_proof_url_protocol_check
  CHECK (proof_url IS NULL OR proof_url ~* '^https?://');
