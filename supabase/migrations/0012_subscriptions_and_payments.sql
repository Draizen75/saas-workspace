-- =============================================================================
-- 0012_subscriptions_and_payments.sql
-- Adds Free / Pro tenant subscription plans and manual QR payment review flow.
-- =============================================================================

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free'
    CHECK (plan IN ('free', 'pro')),
  ADD COLUMN IF NOT EXISTS plan_updated_at timestamptz;

CREATE TABLE IF NOT EXISTS public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  requested_plan text NOT NULL DEFAULT 'pro' CHECK (requested_plan IN ('pro')),
  amount_label text NOT NULL DEFAULT '$19.00',
  payment_method text NOT NULL DEFAULT 'qr_transfer',
  reference_number text NOT NULL
    CHECK (char_length(trim(reference_number)) BETWEEN 4 AND 120),
  proof_url text,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_requests_tenant_created
  ON public.payment_requests(tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_requests_status_created
  ON public.payment_requests(status, created_at DESC);

ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_requests_select_admin_or_super" ON public.payment_requests;
CREATE POLICY "payment_requests_select_admin_or_super"
  ON public.payment_requests
  FOR SELECT
  TO authenticated
  USING (public.is_tenant_admin(tenant_id) OR public.is_super_admin());

DROP POLICY IF EXISTS "payment_requests_insert_active_admin" ON public.payment_requests;
CREATE POLICY "payment_requests_insert_active_admin"
  ON public.payment_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_admin(tenant_id)
    AND public.is_tenant_active(tenant_id)
    AND status = 'pending'
    AND (submitted_by IS NULL OR submitted_by = auth.uid())
  );

DROP POLICY IF EXISTS "payment_requests_update_super_admin" ON public.payment_requests;
CREATE POLICY "payment_requests_update_super_admin"
  ON public.payment_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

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
      plan_updated_at = now()
    WHERE id = v_req.tenant_id;
  END IF;

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION public.review_payment_request(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_payment_request(uuid, text, text) TO authenticated;

-- Prevent tenant admins from changing tenant.plan directly (only Super Admin can upgrade/downgrade)
CREATE OR REPLACE FUNCTION public.guard_tenant_plan_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.plan IS DISTINCT FROM OLD.plan OR NEW.plan_updated_at IS DISTINCT FROM OLD.plan_updated_at)
     AND NOT public.is_super_admin() THEN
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

-- Enable Supabase Realtime postgres_changes for payment_requests and tenants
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
