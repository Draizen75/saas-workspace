-- =============================================================================
-- 0011_delete_user_account.sql
-- Allows an authenticated user to permanently delete their own account.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sole_admin_tenant text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  -- Prevent orphaning an organization that still has other members
  SELECT t.name
  INTO v_sole_admin_tenant
  FROM public.memberships m
  JOIN public.roles r ON r.id = m.role_id
  JOIN public.tenants t ON t.id = m.tenant_id
  WHERE m.user_id = v_uid
    AND r.name = 'admin'
    AND EXISTS (
      SELECT 1
      FROM public.memberships m_other
      WHERE m_other.tenant_id = m.tenant_id
        AND m_other.user_id <> v_uid
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.memberships m_admin
      JOIN public.roles r_admin ON r_admin.id = m_admin.role_id
      WHERE m_admin.tenant_id = m.tenant_id
        AND m_admin.user_id <> v_uid
        AND r_admin.name = 'admin'
    )
  LIMIT 1;

  IF v_sole_admin_tenant IS NOT NULL THEN
    RAISE EXCEPTION 'Transfer admin ownership in "%" before deleting your account.', v_sole_admin_tenant
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
