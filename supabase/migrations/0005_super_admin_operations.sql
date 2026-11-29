-- =============================================================================
-- Migration: 0005_super_admin_operations.sql
-- Description: Adds complete platform Super Admin operations:
--   1. Allow Super Admin to DELETE tenants (cascades tenant-scoped data)
--   2. Safe RPC to read aggregate tenant metrics without exposing private rows
--   3. Safe RPC to grant/revoke super_admin with last-super-admin protection
-- =============================================================================

-- 1. Allow Super Admin to delete tenants
GRANT DELETE ON public.tenants TO authenticated;

DROP POLICY IF EXISTS "tenants_delete_super_admin" ON public.tenants;
CREATE POLICY "tenants_delete_super_admin"
  ON public.tenants
  FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- 2. Aggregate metrics per tenant (counts only — preserves tenant data privacy)
CREATE OR REPLACE FUNCTION public.platform_get_tenant_metrics(p_tenant_id uuid)
RETURNS TABLE (
  member_count bigint,
  project_count bigint,
  task_count bigint,
  message_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Platform Super Admin permissions required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT count(*) FROM public.memberships WHERE tenant_id = p_tenant_id),
    (SELECT count(*) FROM public.projects WHERE tenant_id = p_tenant_id),
    (SELECT count(*) FROM public.tasks WHERE tenant_id = p_tenant_id),
    (SELECT count(*) FROM public.messages WHERE tenant_id = p_tenant_id);
END;
$$;

REVOKE ALL ON FUNCTION public.platform_get_tenant_metrics(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_get_tenant_metrics(uuid) TO authenticated;

-- 3. Grant or revoke super_admin role (prevents removing the last super_admin)
CREATE OR REPLACE FUNCTION public.set_platform_super_admin(
  p_target_user_id uuid,
  p_grant boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_count bigint;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Platform Super Admin permissions required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_target_user_id) THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_grant THEN
    INSERT INTO public.platform_roles (user_id, role)
    VALUES (p_target_user_id, 'super_admin')
    ON CONFLICT (user_id) DO NOTHING;
    RETURN true;
  ELSE
    SELECT count(*) INTO v_admin_count
    FROM public.platform_roles
    WHERE role = 'super_admin';

    IF v_admin_count <= 1 AND EXISTS (
      SELECT 1 FROM public.platform_roles
      WHERE user_id = p_target_user_id AND role = 'super_admin'
    ) THEN
      RAISE EXCEPTION 'Cannot revoke the last platform super admin' USING ERRCODE = 'P0001';
    END IF;

    DELETE FROM public.platform_roles
    WHERE user_id = p_target_user_id AND role = 'super_admin';
    RETURN false;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_platform_super_admin(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_platform_super_admin(uuid, boolean) TO authenticated;
