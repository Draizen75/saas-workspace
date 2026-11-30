-- =============================================================================
-- 0016_platform_billing_settings.sql
-- Stores customizable Super Admin QR payment settings (price, channels, QR).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.platform_billing_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  pro_price_label text NOT NULL DEFAULT '₱999.00'
    CHECK (char_length(trim(pro_price_label)) BETWEEN 1 AND 40),
  account_name text NOT NULL DEFAULT 'SaaS Workspace'
    CHECK (char_length(trim(account_name)) BETWEEN 1 AND 120),
  account_number text NOT NULL DEFAULT ''
    CHECK (char_length(account_number) <= 120),
  qr_image_url text,
  instructions text NOT NULL DEFAULT 'Scan the QR code to send your payment, then submit your reference number for verification.'
    CHECK (char_length(instructions) <= 600),
  enabled_methods text[] NOT NULL DEFAULT ARRAY['gcash', 'maya', 'bank_qrph', 'other_ewallet'],
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_billing_settings_methods_nonempty
    CHECK (cardinality(enabled_methods) >= 1)
);

INSERT INTO public.platform_billing_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS platform_billing_settings_set_updated_at ON public.platform_billing_settings;
CREATE TRIGGER platform_billing_settings_set_updated_at
  BEFORE UPDATE ON public.platform_billing_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.platform_billing_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.platform_billing_settings TO authenticated;

DROP POLICY IF EXISTS "platform_billing_settings_select_authenticated" ON public.platform_billing_settings;
CREATE POLICY "platform_billing_settings_select_authenticated"
  ON public.platform_billing_settings
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "platform_billing_settings_insert_super_admin" ON public.platform_billing_settings;
CREATE POLICY "platform_billing_settings_insert_super_admin"
  ON public.platform_billing_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "platform_billing_settings_update_super_admin" ON public.platform_billing_settings;
CREATE POLICY "platform_billing_settings_update_super_admin"
  ON public.platform_billing_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());
