-- =============================================================================
-- 0021_message_envelope_encryption.sql
-- Adds Server-Side Envelope Encryption (AES-256-GCM) for tenant messages:
--   1. tenant_encryption_keys stores each tenant's wrapped Data Encryption Key (DEK)
--   2. messages stores ciphertext, iv, auth_tag, and key_version
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_encryption_keys (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  encrypted_dek text NOT NULL,
  dek_iv text NOT NULL,
  dek_auth_tag text NOT NULL,
  key_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_encryption_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_keys_select_member" ON public.tenant_encryption_keys;
CREATE POLICY "tenant_keys_select_member"
  ON public.tenant_encryption_keys FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "tenant_keys_insert_member" ON public.tenant_encryption_keys;
CREATE POLICY "tenant_keys_insert_member"
  ON public.tenant_encryption_keys FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

GRANT SELECT, INSERT ON public.tenant_encryption_keys TO authenticated;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS ciphertext text,
  ADD COLUMN IF NOT EXISTS iv text,
  ADD COLUMN IF NOT EXISTS auth_tag text,
  ADD COLUMN IF NOT EXISTS key_version integer;
