-- =============================================================================
-- Seed Script: supabase/seed/seed.sql
-- Description: Idempotent seed data for SaaS Workspace.
-- Safe to run multiple times in Supabase SQL Editor or via Supabase CLI.
-- =============================================================================

-- 1. Ensure organization roles exist
INSERT INTO public.roles (name, description)
VALUES
  ('admin', 'Organization administrator with full workspace management permissions'),
  ('member', 'Standard organization member with access to workspace resources')
ON CONFLICT (name) DO NOTHING;

-- 2. Optional: Promote an existing Supabase Auth user to Super Admin
-- Replace the email below with your own registered user email and run once
-- in the Supabase SQL Editor:
--
-- INSERT INTO public.platform_roles (user_id, role)
-- SELECT id, 'super_admin'
-- FROM auth.users
-- WHERE email = 'your-super-admin@example.com'
-- ON CONFLICT (user_id) DO NOTHING;

-- 3. Optional: Sample Tenants (useful for local/staging demos)
-- Note: Tenants created here will automatically get a #general conversation
-- via the `on_tenant_created` trigger.
INSERT INTO public.tenants (name, slug, status)
VALUES
  ('Acme Engineering', 'acme-engineering', 'active'),
  ('Northstar Labs', 'northstar-labs', 'active')
ON CONFLICT (slug) DO NOTHING;
