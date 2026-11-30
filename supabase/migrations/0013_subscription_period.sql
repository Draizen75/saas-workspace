-- =============================================================================
-- 0013_subscription_period.sql
-- Adds 30-day monthly subscription start/expiry tracking to tenants.
-- =============================================================================

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS plan_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz;

-- Backfill existing Pro tenants without an expiration date
UPDATE public.tenants
SET
  plan_started_at = COALESCE(plan_started_at, plan_updated_at, now()),
  plan_expires_at = COALESCE(plan_expires_at, COALESCE(plan_updated_at, now()) + interval '30 days')
WHERE plan = 'pro'
  AND plan_expires_at IS NULL;

CREATE OR REPLACE FUNCTION public.guard_tenant_plan_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    NEW.plan IS DISTINCT FROM OLD.plan
    OR NEW.plan_updated_at IS DISTINCT FROM OLD.plan_updated_at
    OR NEW.plan_started_at IS DISTINCT FROM OLD.plan_started_at
    OR NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at
  ) AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only platform super admins can change tenant subscription plan'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tenants_guard_plan_change ON public.tenants;
CREATE TRIGGER tenants_guard_plan_change
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_tenant_plan_change();

CREATE OR REPLACE FUNCTION public.review_payment_request(
  p_request_id uuid,
  p_decision text,
  p_review_note text DEFAULT NULL
)
RETURNS public.payment_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.payment_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Platform super admin access required'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_req
  FROM public.payment_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment request not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Payment request has already been reviewed'
      USING ERRCODE = '23505';
  END IF;

  UPDATE public.payment_requests
  SET
    status = p_decision,
    reviewed_by = v_uid,
    reviewed_at = now(),
    review_note = NULLIF(trim(COALESCE(p_review_note, '')), '')
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  IF p_decision = 'approved' THEN
    UPDATE public.tenants
    SET
      plan = v_req.requested_plan,
      plan_started_at = CASE
        WHEN plan = 'pro' AND plan_expires_at IS NOT NULL AND plan_expires_at > now()
          THEN COALESCE(plan_started_at, now())
        ELSE now()
      END,
      plan_expires_at = GREATEST(COALESCE(plan_expires_at, now()), now()) + interval '30 days',
      plan_updated_at = now()
    WHERE id = v_req.tenant_id;
  END IF;

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.review_payment_request(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_payment_request(uuid, text, text) TO authenticated;

-- Ensure Realtime publication includes payment_requests and tenants (idempotent)
DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['payment_requests', 'tenants']
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;
