-- =============================================================================
-- Migration: 0003_member_invite_rpc.sql
-- Description: Secure RPC for tenant admins to add an existing user by email
-- without exposing all platform profiles to client-side SELECT queries.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.add_tenant_member_by_email(
  p_tenant_id uuid,
  p_email text,
  p_role_name text
)
RETURNS public.memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_role_id smallint;
  v_membership public.memberships;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_active(p_tenant_id) THEN
    RAISE EXCEPTION 'Organization is suspended or does not exist' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_admin(p_tenant_id) THEN
    RAISE EXCEPTION 'Organization administrator permissions required' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_user_id
  FROM public.profiles
  WHERE lower(email) = lower(trim(p_email));

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No registered user found with that email' USING ERRCODE = 'P0002';
  END IF;

  SELECT id INTO v_role_id
  FROM public.roles
  WHERE name = p_role_name;

  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'Invalid role specified' USING ERRCODE = '22P02';
  END IF;

  INSERT INTO public.memberships (tenant_id, user_id, role_id)
  VALUES (p_tenant_id, v_user_id, v_role_id)
  RETURNING * INTO v_membership;

  RETURN v_membership;
END;
$$;

REVOKE ALL ON FUNCTION public.add_tenant_member_by_email(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_tenant_member_by_email(uuid, text, text) TO authenticated;
