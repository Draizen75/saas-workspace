-- =============================================================================
-- 0017_p0_database_security_hardening.sql
-- Enforces critical security and business invariants at the database level:
--   P0.1: Restrict non-admin task updates to status (and completion proof on Pro).
--   P0.2: Enforce Free/Pro subscription quotas & soft-locks atomically via
--         transaction-scoped advisory locks per tenant.
--   P0.3: Revoke direct INSERT on activity_logs & notifications from ordinary
--         authenticated users; provide validated SECURITY DEFINER RPCs.
--   P0.4: Enforce last-admin protection atomically on memberships UPDATE/DELETE.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper: Resolve effective tenant plan (Pro only if not expired)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.effective_tenant_plan(p_tenant_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN t.plan = 'pro' AND (t.plan_expires_at IS NULL OR t.plan_expires_at > now())
      THEN 'pro'
    ELSE 'free'
  END
  FROM public.tenants t
  WHERE t.id = p_tenant_id;
$$;

REVOKE ALL ON FUNCTION public.effective_tenant_plan(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.effective_tenant_plan(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- P0.1: Task-field permission guard (database-enforced)
-- -----------------------------------------------------------------------------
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
  IF NOT public.is_tenant_admin(OLD.tenant_id) THEN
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

DROP TRIGGER IF EXISTS tasks_guard_update_permissions ON public.tasks;
CREATE TRIGGER tasks_guard_update_permissions
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_task_update_permissions();

-- -----------------------------------------------------------------------------
-- P0.2: Atomic subscription quota & soft-lock enforcement (database-enforced)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_tenant_project_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_active_count integer;
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.status <> 'active' OR OLD.status = 'active') THEN
    RETURN NEW;
  END IF;

  IF NEW.status <> 'active' THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('quota:' || NEW.tenant_id::text));

  v_plan := public.effective_tenant_plan(NEW.tenant_id);
  IF v_plan = 'pro' THEN
    RETURN NEW;
  END IF;

  SELECT count(*)::integer
  INTO v_active_count
  FROM public.projects
  WHERE tenant_id = NEW.tenant_id
    AND status = 'active'
    AND id <> NEW.id;

  IF v_active_count >= 3 THEN
    RAISE EXCEPTION 'Free plan is limited to 3 active projects. Archive unused projects or upgrade to Pro.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS projects_enforce_quota ON public.projects;
CREATE TRIGGER projects_enforce_quota
  BEFORE INSERT OR UPDATE OF status ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tenant_project_quota();

CREATE OR REPLACE FUNCTION public.enforce_tenant_member_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_member_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('quota:' || NEW.tenant_id::text));

  v_plan := public.effective_tenant_plan(NEW.tenant_id);
  IF v_plan = 'pro' THEN
    RETURN NEW;
  END IF;

  SELECT count(*)::integer
  INTO v_member_count
  FROM public.memberships
  WHERE tenant_id = NEW.tenant_id;

  IF v_member_count >= 5 THEN
    RAISE EXCEPTION 'Free plan is limited to 5 members. Remove excess members or upgrade to Pro.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS memberships_enforce_quota ON public.memberships;
CREATE TRIGGER memberships_enforce_quota
  BEFORE INSERT ON public.memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tenant_member_quota();

CREATE OR REPLACE FUNCTION public.enforce_tenant_task_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_member_count integer;
  v_active_projects integer;
  v_task_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('quota:' || NEW.tenant_id::text));

  v_plan := public.effective_tenant_plan(NEW.tenant_id);
  IF v_plan = 'pro' THEN
    RETURN NEW;
  END IF;

  SELECT count(*)::integer
  INTO v_member_count
  FROM public.memberships
  WHERE tenant_id = NEW.tenant_id;

  IF v_member_count > 5 THEN
    RAISE EXCEPTION 'Workspace exceeds Free limit of 5 members. Remove excess members or upgrade to Pro.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::integer
  INTO v_active_projects
  FROM public.projects
  WHERE tenant_id = NEW.tenant_id
    AND status = 'active';

  IF v_active_projects > 3 THEN
    RAISE EXCEPTION 'Workspace exceeds Free limit of 3 active projects. Archive excess projects or upgrade to Pro.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)::integer
  INTO v_task_count
  FROM public.tasks
  WHERE tenant_id = NEW.tenant_id
    AND project_id = NEW.project_id
    AND id <> NEW.id;

  IF (TG_OP = 'INSERT' AND v_task_count >= 25) OR (TG_OP = 'UPDATE' AND v_task_count >= 25) THEN
    RAISE EXCEPTION 'Project exceeds Free limit of 25 tasks. Delete excess tasks or upgrade to Pro.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tasks_enforce_quota ON public.tasks;
CREATE TRIGGER tasks_enforce_quota
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tenant_task_quota();

-- -----------------------------------------------------------------------------
-- P0.3: Prevent forged activity_logs & notifications
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "activity_logs_insert_tenant_member" ON public.activity_logs;
DROP POLICY IF EXISTS "notifications_insert_tenant_member" ON public.notifications;

REVOKE INSERT ON public.activity_logs FROM authenticated;
REVOKE INSERT ON public.notifications FROM authenticated;

CREATE OR REPLACE FUNCTION public.log_tenant_activity(
  p_tenant_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_entity_title text,
  p_action text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_log_id uuid;
  v_entity_exists boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_member(p_tenant_id) OR NOT public.is_tenant_active(p_tenant_id) THEN
    RAISE EXCEPTION 'Active organization membership required'
      USING ERRCODE = '42501';
  END IF;

  IF p_entity_type NOT IN ('project', 'task') THEN
    RAISE EXCEPTION 'Invalid activity entity_type'
      USING ERRCODE = '22023';
  END IF;

  IF p_action NOT IN ('created', 'updated', 'status_changed', 'deleted') THEN
    RAISE EXCEPTION 'Invalid activity action'
      USING ERRCODE = '22023';
  END IF;

  IF p_action <> 'deleted' THEN
    IF p_entity_type = 'project' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.projects
        WHERE id = p_entity_id AND tenant_id = p_tenant_id
      ) INTO v_entity_exists;
    ELSE
      SELECT EXISTS (
        SELECT 1 FROM public.tasks
        WHERE id = p_entity_id AND tenant_id = p_tenant_id
      ) INTO v_entity_exists;
    END IF;

    IF NOT v_entity_exists THEN
      RAISE EXCEPTION 'Referenced entity does not belong to this organization'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.activity_logs (
    tenant_id,
    actor_id,
    entity_type,
    entity_id,
    entity_title,
    action,
    metadata
  )
  VALUES (
    p_tenant_id,
    v_uid,
    p_entity_type,
    p_entity_id,
    left(trim(COALESCE(p_entity_title, '')), 200),
    p_action,
    COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.log_tenant_activity(uuid, text, uuid, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_tenant_activity(uuid, text, uuid, text, text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_tenant_notification(
  p_tenant_id uuid,
  p_recipient_ids uuid[],
  p_type text,
  p_title text,
  p_body text DEFAULT '',
  p_link text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_inserted integer := 0;
  v_safe_link text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_member(p_tenant_id) OR NOT public.is_tenant_active(p_tenant_id) THEN
    RAISE EXCEPTION 'Active organization membership required'
      USING ERRCODE = '42501';
  END IF;

  IF p_type NOT IN ('task_assigned', 'task_updated', 'project_created', 'project_updated', 'member_added') THEN
    RAISE EXCEPTION 'Invalid notification type'
      USING ERRCODE = '22023';
  END IF;

  -- Restrict links to safe relative workspace paths
  IF p_link IS NOT NULL AND (p_link !~ '^/[a-zA-Z0-9/_-]+$' OR p_link LIKE '//%') THEN
    v_safe_link := NULL;
  ELSE
    v_safe_link := p_link;
  END IF;

  INSERT INTO public.notifications (
    tenant_id,
    user_id,
    actor_id,
    type,
    title,
    body,
    link
  )
  SELECT
    p_tenant_id,
    m.user_id,
    v_uid,
    p_type,
    left(trim(COALESCE(p_title, '')), 200),
    left(trim(COALESCE(p_body, '')), 500),
    v_safe_link
  FROM public.memberships m
  WHERE m.tenant_id = p_tenant_id
    AND m.user_id = ANY(COALESCE(p_recipient_ids, ARRAY[]::uuid[]))
    AND m.user_id <> v_uid;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tenant_notification(uuid, uuid[], text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_tenant_notification(uuid, uuid[], text, text, text, text) TO authenticated;

-- -----------------------------------------------------------------------------
-- P0.4: Atomic last-admin protection on memberships (database-enforced)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_last_tenant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_role text;
  v_new_role text;
  v_other_admin_count integer;
  v_other_member_count integer;
  v_tenant_exists boolean;
BEGIN
  SELECT name INTO v_old_role
  FROM public.roles
  WHERE id = OLD.role_id;

  IF v_old_role <> 'admin' THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT name INTO v_new_role
    FROM public.roles
    WHERE id = NEW.role_id;

    IF v_new_role = 'admin' AND NEW.tenant_id = OLD.tenant_id THEN
      RETURN NEW;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('admin:' || OLD.tenant_id::text));

  -- Allow cascade deletes when the tenant itself is being deleted
  SELECT EXISTS (
    SELECT 1 FROM public.tenants WHERE id = OLD.tenant_id
  ) INTO v_tenant_exists;

  IF TG_OP = 'DELETE' AND NOT v_tenant_exists THEN
    RETURN OLD;
  END IF;

  SELECT count(*)::integer
  INTO v_other_admin_count
  FROM public.memberships m
  JOIN public.roles r ON r.id = m.role_id
  WHERE m.tenant_id = OLD.tenant_id
    AND m.id <> OLD.id
    AND r.name = 'admin';

  IF v_other_admin_count > 0 THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  -- If deleting the sole member of an empty personal org (e.g. account deletion),
  -- allow it only when no other members remain to be stranded without an admin.
  IF TG_OP = 'DELETE' THEN
    SELECT count(*)::integer
    INTO v_other_member_count
    FROM public.memberships m
    WHERE m.tenant_id = OLD.tenant_id
      AND m.id <> OLD.id;

    IF v_other_member_count = 0 THEN
      RETURN OLD;
    END IF;
  END IF;

  RAISE EXCEPTION 'Cannot remove or demote the last administrator of an organization'
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS memberships_guard_last_admin ON public.memberships;
CREATE TRIGGER memberships_guard_last_admin
  BEFORE UPDATE OF role_id, tenant_id OR DELETE ON public.memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_last_tenant_admin();
