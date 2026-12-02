-- =============================================================================
-- Platform Super Admin User Operations
-- Allows platform super_admins to update user profile names and delete
-- problematic user accounts (with self-delete and sole-admin protections).
-- =============================================================================

-- 1. Allow super_admin to update profiles (e.g., fix display name)
DROP POLICY IF EXISTS "profiles_update_super_admin" ON public.profiles;
CREATE POLICY "profiles_update_super_admin"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 2. RPC to delete a user account safely as super_admin
CREATE OR REPLACE FUNCTION public.platform_delete_user(p_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sole_admin_tenant text;
BEGIN
  IF v_uid IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Platform Super Admin permissions required'
      USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id = v_uid THEN
    RAISE EXCEPTION 'You cannot delete your own account from the Platform Console.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_target_user_id) THEN
    RAISE EXCEPTION 'User not found'
      USING ERRCODE = 'P0002';
  END IF;

  -- Prevent orphaning an organization that still has other members
  SELECT t.name
  INTO v_sole_admin_tenant
  FROM public.memberships m
  JOIN public.roles r ON r.id = m.role_id
  JOIN public.tenants t ON t.id = m.tenant_id
  WHERE m.user_id = p_target_user_id
    AND r.name = 'admin'
    AND EXISTS (
      SELECT 1
      FROM public.memberships m_other
      WHERE m_other.tenant_id = m.tenant_id
        AND m_other.user_id <> p_target_user_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.memberships m_admin
      JOIN public.roles r_admin ON r_admin.id = m_admin.role_id
      WHERE m_admin.tenant_id = m.tenant_id
        AND m_admin.user_id <> p_target_user_id
        AND r_admin.name = 'admin'
    )
  LIMIT 1;

  IF v_sole_admin_tenant IS NOT NULL THEN
    RAISE EXCEPTION 'User is the sole admin of "%" with other members. Assign another admin first.', v_sole_admin_tenant
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM auth.users WHERE id = p_target_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.platform_delete_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_delete_user(uuid) TO authenticated;
