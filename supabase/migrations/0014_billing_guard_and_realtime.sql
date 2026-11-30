-- =============================================================================
-- 0014_billing_guard_and_realtime.sql
-- Ensures the plan-change guard trigger and Realtime publication are enabled.
-- =============================================================================

DROP TRIGGER IF EXISTS tenants_guard_plan_change ON public.tenants;
CREATE TRIGGER tenants_guard_plan_change
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_tenant_plan_change();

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
