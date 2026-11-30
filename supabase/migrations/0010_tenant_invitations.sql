-- =============================================================================
-- Migration: 0010_tenant_invitations.sql
-- Description: Signed email invite tokens for onboarding unregistered users
-- into an organization with strict email-matching and expiry enforcement.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  email text NOT NULL,
  role_name text NOT NULL CHECK (role_name IN ('admin', 'member')),
  token_hash text NOT NULL UNIQUE,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_invitations_pending_email
  ON public.tenant_invitations (tenant_id, lower(email))
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_tenant_created
  ON public.tenant_invitations (tenant_id, created_at DESC);

ALTER TABLE public.tenant_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tenant admins can view invitations" ON public.tenant_invitations;
CREATE POLICY "Tenant admins can view invitations"
  ON public.tenant_invitations FOR SELECT
  TO authenticated
  USING (public.is_tenant_admin(tenant_id));

DROP POLICY IF EXISTS "Active tenant admins can create invitations" ON public.tenant_invitations;
CREATE POLICY "Active tenant admins can create invitations"
  ON public.tenant_invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_active(tenant_id)
    AND public.is_tenant_admin(tenant_id)
  );

DROP POLICY IF EXISTS "Active tenant admins can revoke invitations" ON public.tenant_invitations;
CREATE POLICY "Active tenant admins can revoke invitations"
  ON public.tenant_invitations FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_active(tenant_id)
    AND public.is_tenant_admin(tenant_id)
  )
  WITH CHECK (
    public.is_tenant_active(tenant_id)
    AND public.is_tenant_admin(tenant_id)
  );

CREATE OR REPLACE FUNCTION public.accept_tenant_invitation(
  p_token_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_inv public.tenant_invitations;
  v_tenant_name text;
  v_role_id smallint;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT email INTO v_user_email
  FROM public.profiles
  WHERE id = v_user_id;

  IF v_user_email IS NULL OR length(trim(v_user_email)) = 0 THEN
    v_user_email := auth.jwt() ->> 'email';
  END IF;

  SELECT * INTO v_inv
  FROM public.tenant_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF v_inv.id IS NULL THEN
    RAISE EXCEPTION 'Invitation not found or invalid' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation has been revoked' USING ERRCODE = '42501';
  END IF;

  IF v_inv.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation has already been accepted' USING ERRCODE = '23505';
  END IF;

  IF v_inv.expires_at <= now() THEN
    RAISE EXCEPTION 'This invitation has expired' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_active(v_inv.tenant_id) THEN
    RAISE EXCEPTION 'Organization is suspended or does not exist' USING ERRCODE = '42501';
  END IF;

  IF v_user_email IS NULL OR lower(trim(v_user_email)) <> lower(trim(v_inv.email)) THEN
    RAISE EXCEPTION 'This invitation was issued for a different email address' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_role_id
  FROM public.roles
  WHERE name = v_inv.role_name;

  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'Invalid role on invitation' USING ERRCODE = '22P02';
  END IF;

  SELECT name INTO v_tenant_name
  FROM public.tenants
  WHERE id = v_inv.tenant_id;

  INSERT INTO public.memberships (tenant_id, user_id, role_id)
  VALUES (v_inv.tenant_id, v_user_id, v_role_id)
  ON CONFLICT (tenant_id, user_id) DO NOTHING;

  UPDATE public.tenant_invitations
  SET accepted_at = now()
  WHERE id = v_inv.id;

  RETURN jsonb_build_object(
    'tenant_id', v_inv.tenant_id,
    'tenant_name', COALESCE(v_tenant_name, 'Organization'),
    'role', v_inv.role_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.accept_tenant_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_tenant_invitation(text) TO authenticated;
