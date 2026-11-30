-- =============================================================================
-- 0015_peso_payment_methods.sql
-- Updates default payment amount to Philippine Peso (₱999.00) and GCash.
-- =============================================================================

ALTER TABLE public.payment_requests
  ALTER COLUMN amount_label SET DEFAULT '₱999.00',
  ALTER COLUMN payment_method SET DEFAULT 'gcash';
