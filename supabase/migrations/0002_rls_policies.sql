-- =============================================================================
-- Migration: 0002_rls_policies.sql
-- Description: Enables Row Level Security (RLS), defines SECURITY DEFINER
-- helper functions, atomic tenant creation RPC, and explicit RBAC policies.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Helper Functions (SECURITY DEFINER to avoid RLS recursion on memberships)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_member(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships
    WHERE tenant_id = p_tenant_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    INNER JOIN public.roles r ON r.id = m.role_id
    WHERE m.tenant_id = p_tenant_id
      AND m.user_id = auth.uid()
      AND r.name = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_active(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenants
    WHERE id = p_tenant_id
      AND status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_tenant_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_tenant_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_tenant_active(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_tenant_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_tenant_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_tenant_active(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Atomic Tenant Creation RPC & Status Protection Trigger
-- -----------------------------------------------------------------------------

-- Creates a tenant and assigns the caller as its initial 'admin' in one transaction.
-- Avoids orphaned tenants and the INSERT ... RETURNING RLS catch-22.
CREATE OR REPLACE FUNCTION public.create_tenant_with_admin(
  p_name text,
  p_slug text
)
RETURNS public.tenants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_admin_role_id smallint;
  v_tenant public.tenants;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_admin_role_id
  FROM public.roles
  WHERE name = 'admin';

  IF v_admin_role_id IS NULL THEN
    RAISE EXCEPTION 'Admin role not configured' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.tenants (name, slug)
  VALUES (trim(p_name), lower(trim(p_slug)))
  RETURNING * INTO v_tenant;

  INSERT INTO public.memberships (tenant_id, user_id, role_id)
  VALUES (v_tenant.id, v_user_id, v_admin_role_id);

  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tenant_with_admin(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_tenant_with_admin(text, text) TO authenticated;

-- Prevent tenant admins from changing tenant.status (only Super Admin can suspend/activate)
CREATE OR REPLACE FUNCTION public.guard_tenant_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only platform super admins can change tenant status'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tenants_guard_status_change
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_tenant_status_change();

-- -----------------------------------------------------------------------------
-- 3. Explicit Table Grants for `authenticated`
-- (Works whether or not automatic API grants are enabled in Supabase)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT ON public.roles, public.platform_roles, public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, UPDATE ON public.tenants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.memberships, public.projects, public.tasks TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Enable Row Level Security on All Tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 5. RLS Policies
-- -----------------------------------------------------------------------------

-- === profiles ===
CREATE POLICY "profiles_select_own_or_shared_tenant"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.memberships m_self
      INNER JOIN public.memberships m_other ON m_self.tenant_id = m_other.tenant_id
      WHERE m_self.user_id = auth.uid()
        AND m_other.user_id = profiles.id
    )
  );

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- === roles ===
CREATE POLICY "roles_select_authenticated"
  ON public.roles FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- === platform_roles ===
-- Read own platform role only; all writes blocked from client APIs
CREATE POLICY "platform_roles_select_own"
  ON public.platform_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- === tenants ===
CREATE POLICY "tenants_select_member_or_super_admin"
  ON public.tenants FOR SELECT
  TO authenticated
  USING (
    public.is_tenant_member(id)
    OR public.is_super_admin()
  );

CREATE POLICY "tenants_update_admin_or_super_admin"
  ON public.tenants FOR UPDATE
  TO authenticated
  USING (
    (public.is_tenant_admin(id) AND public.is_tenant_active(id))
    OR public.is_super_admin()
  )
  WITH CHECK (
    (public.is_tenant_admin(id) AND public.is_tenant_active(id))
    OR public.is_super_admin()
  );

-- === memberships ===
CREATE POLICY "memberships_select_tenant_member_or_super_admin"
  ON public.memberships FOR SELECT
  TO authenticated
  USING (
    public.is_tenant_member(tenant_id)
    OR public.is_super_admin()
  );

CREATE POLICY "memberships_insert_tenant_admin"
  ON public.memberships FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

CREATE POLICY "memberships_update_tenant_admin"
  ON public.memberships FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  )
  WITH CHECK (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

CREATE POLICY "memberships_delete_admin_or_self"
  ON public.memberships FOR DELETE
  TO authenticated
  USING (
    (public.is_tenant_admin(tenant_id) AND public.is_tenant_active(tenant_id))
    OR user_id = auth.uid()
  );

-- === projects ===
CREATE POLICY "projects_select_tenant_member"
  ON public.projects FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "projects_insert_tenant_admin"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
    AND created_by = auth.uid()
  );

CREATE POLICY "projects_update_tenant_admin"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  )
  WITH CHECK (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

CREATE POLICY "projects_delete_tenant_admin"
  ON public.projects FOR DELETE
  TO authenticated
  USING (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

-- === tasks ===
CREATE POLICY "tasks_select_tenant_member"
  ON public.tasks FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "tasks_insert_tenant_admin"
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
    AND created_by = auth.uid()
  );

-- Admins can update any task in their active tenant;
-- Members can update tasks assigned to them in their active tenant.
CREATE POLICY "tasks_update_admin_or_assignee"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_active(tenant_id)
    AND (
      public.is_tenant_admin(tenant_id)
      OR (public.is_tenant_member(tenant_id) AND assigned_to = auth.uid())
    )
  )
  WITH CHECK (
    public.is_tenant_active(tenant_id)
    AND (
      public.is_tenant_admin(tenant_id)
      OR (public.is_tenant_member(tenant_id) AND assigned_to = auth.uid())
    )
  );

CREATE POLICY "tasks_delete_tenant_admin"
  ON public.tasks FOR DELETE
  TO authenticated
  USING (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
  );

-- === conversations ===
CREATE POLICY "conversations_select_tenant_member"
  ON public.conversations FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

-- === messages ===
CREATE POLICY "messages_select_tenant_member"
  ON public.messages FOR SELECT
  TO authenticated
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "messages_insert_tenant_member"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id)
    AND public.is_tenant_active(tenant_id)
    AND sender_id = auth.uid()
  );

CREATE POLICY "messages_delete_sender_or_admin"
  ON public.messages FOR DELETE
  TO authenticated
  USING (
    public.is_tenant_active(tenant_id)
    AND (
      sender_id = auth.uid()
      OR public.is_tenant_admin(tenant_id)
    )
  );
