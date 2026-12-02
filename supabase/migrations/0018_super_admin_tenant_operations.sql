-- =============================================================================
-- Platform Super Admin Tenant Operations (Monitoring & Emergency Interventions)
-- Allows platform super_admins to inspect and manage tenant projects, tasks,
-- and organization memberships directly from the Platform Console.
-- =============================================================================

-- 1. Memberships: allow super_admin to update roles and remove members
DROP POLICY IF EXISTS "memberships_update_super_admin" ON public.memberships;
CREATE POLICY "memberships_update_super_admin"
  ON public.memberships FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "memberships_delete_super_admin" ON public.memberships;
CREATE POLICY "memberships_delete_super_admin"
  ON public.memberships FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- 2. Projects: allow super_admin to view, update (e.g. archive/restore), and delete
DROP POLICY IF EXISTS "projects_select_super_admin" ON public.projects;
CREATE POLICY "projects_select_super_admin"
  ON public.projects FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "projects_update_super_admin" ON public.projects;
CREATE POLICY "projects_update_super_admin"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "projects_delete_super_admin" ON public.projects;
CREATE POLICY "projects_delete_super_admin"
  ON public.projects FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- 3. Tasks: allow super_admin to view, update, and delete
DROP POLICY IF EXISTS "tasks_select_super_admin" ON public.tasks;
CREATE POLICY "tasks_select_super_admin"
  ON public.tasks FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "tasks_update_super_admin" ON public.tasks;
CREATE POLICY "tasks_update_super_admin"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "tasks_delete_super_admin" ON public.tasks;
CREATE POLICY "tasks_delete_super_admin"
  ON public.tasks FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- 4. Allow super_admin in guard_task_update_permissions() trigger
CREATE OR REPLACE FUNCTION public.guard_task_update_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_plan text;
BEGIN
  -- Allow privileged maintenance / cascade operations when no JWT user context
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Immutable columns for everyone
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.project_id IS DISTINCT FROM OLD.project_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Cannot modify immutable task fields'
      USING ERRCODE = '42501';
  END IF;

  -- Non-admins (assigned members) may only transition status (and Pro proof on Done)
  IF NOT public.is_tenant_admin(OLD.tenant_id) AND NOT public.is_super_admin() THEN
    IF NOT public.is_tenant_member(OLD.tenant_id) OR OLD.assigned_to IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'Only assigned members or admins can update this task'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.priority IS DISTINCT FROM OLD.priority
       OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
       OR NEW.due_date IS DISTINCT FROM OLD.due_date THEN
      RAISE EXCEPTION 'Only organization administrators can modify task metadata or assignment'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Validate completion proof state transitions & Pro-only gate
  v_plan := public.effective_tenant_plan(OLD.tenant_id);

  IF NEW.status = 'done' THEN
    IF v_plan = 'free' AND (
      (NEW.completion_note IS DISTINCT FROM OLD.completion_note AND NULLIF(trim(COALESCE(NEW.completion_note, '')), '') IS NOT NULL)
      OR (NEW.proof_url IS DISTINCT FROM OLD.proof_url AND NULLIF(trim(COALESCE(NEW.proof_url, '')), '') IS NOT NULL)
    ) THEN
      RAISE EXCEPTION 'Completion proof notes and links require the Pro plan'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.status IS DISTINCT FROM 'done' THEN
      NEW.completed_at := COALESCE(NEW.completed_at, now());
      NEW.completed_by := COALESCE(NEW.completed_by, v_uid);
    END IF;
  ELSE
    -- When status is not done, completion fields must remain cleared
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.completed_at := NULL;
      NEW.completed_by := NULL;
      NEW.completion_note := NULL;
      NEW.proof_url := NULL;
    ELSIF NEW.completion_note IS DISTINCT FROM OLD.completion_note
       OR NEW.proof_url IS DISTINCT FROM OLD.proof_url
       OR NEW.completed_at IS DISTINCT FROM OLD.completed_at
       OR NEW.completed_by IS DISTINCT FROM OLD.completed_by THEN
      RAISE EXCEPTION 'Completion proof can only be modified when task status is done'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
