-- =============================================================================
-- Migration: 0001_initial_schema.sql
-- Description: Core multi-tenant relational schema for SaaS Workspace.
-- Enforces tenant isolation at the database constraint level using composite
-- foreign keys, unique constraints, check constraints, and indexes.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Utility trigger function: automatically update `updated_at` timestamps
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text NOT NULL DEFAULT '',
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a profile row when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. Tenants (Organizations / Workspaces)
-- -----------------------------------------------------------------------------
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  slug text NOT NULL UNIQUE CHECK (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    AND char_length(slug) BETWEEN 2 AND 64
  ),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_tenants_status ON public.tenants(status);

CREATE TRIGGER tenants_set_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Organization Roles (lookup table: admin, member)
-- -----------------------------------------------------------------------------
CREATE TABLE public.roles (
  id smallserial PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (name IN ('admin', 'member')),
  description text NOT NULL DEFAULT ''
);

INSERT INTO public.roles (name, description)
VALUES
  ('admin', 'Organization administrator with full workspace management permissions'),
  ('member', 'Standard organization member with access to workspace resources')
ON CONFLICT (name) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 5. Platform Roles (Super Admin — separate from organization memberships)
-- -----------------------------------------------------------------------------
CREATE TABLE public.platform_roles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'super_admin' CHECK (role = 'super_admin'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 6. Memberships (User <-> Tenant <-> Role)
-- A user can belong to multiple tenants with a different role in each.
-- -----------------------------------------------------------------------------
CREATE TABLE public.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id smallint NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT memberships_tenant_user_unique UNIQUE (tenant_id, user_id)
);

CREATE INDEX idx_memberships_user_id ON public.memberships(user_id);
CREATE INDEX idx_memberships_tenant_role ON public.memberships(tenant_id, role_id);

-- -----------------------------------------------------------------------------
-- 7. Projects (Tenant-scoped)
-- -----------------------------------------------------------------------------
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Required so child tables (tasks) can reference (tenant_id, project_id)
  CONSTRAINT projects_tenant_id_id_unique UNIQUE (tenant_id, id)
);

CREATE INDEX idx_projects_tenant_status ON public.projects(tenant_id, status);

CREATE TRIGGER projects_set_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. Tasks (Project- and Tenant-scoped with composite FKs)
-- -----------------------------------------------------------------------------
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  assigned_to uuid,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  -- Prevents linking a task to a project from another tenant
  CONSTRAINT tasks_project_same_tenant_fkey
    FOREIGN KEY (tenant_id, project_id)
    REFERENCES public.projects(tenant_id, id)
    ON DELETE CASCADE,

  -- Prevents assigning a task to a user who is not a member of the same tenant.
  -- When assigned_to IS NULL, PostgreSQL MATCH SIMPLE skips the FK check.
  CONSTRAINT tasks_assignee_same_tenant_fkey
    FOREIGN KEY (tenant_id, assigned_to)
    REFERENCES public.memberships(tenant_id, user_id)
    ON DELETE SET NULL (assigned_to)
);

CREATE INDEX idx_tasks_tenant_project ON public.tasks(tenant_id, project_id);
CREATE INDEX idx_tasks_tenant_assigned ON public.tasks(tenant_id, assigned_to);
CREATE INDEX idx_tasks_tenant_status ON public.tasks(tenant_id, status);

CREATE TRIGGER tasks_set_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. Conversations (1 organization-wide channel per tenant for v1)
-- -----------------------------------------------------------------------------
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'general' CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_tenant_id_id_unique UNIQUE (tenant_id, id)
);

-- Automatically create the default #general conversation when a tenant is created
CREATE OR REPLACE FUNCTION public.handle_new_tenant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.conversations (tenant_id, name)
  VALUES (NEW.id, 'general')
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_tenant_created
  AFTER INSERT ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_tenant();

-- -----------------------------------------------------------------------------
-- 10. Messages (Persisted tenant conversation messages)
-- -----------------------------------------------------------------------------
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  content text NOT NULL CHECK (char_length(trim(content)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Prevents posting a message into another tenant's conversation
  CONSTRAINT messages_conversation_same_tenant_fkey
    FOREIGN KEY (tenant_id, conversation_id)
    REFERENCES public.conversations(tenant_id, id)
    ON DELETE CASCADE,

  -- Prevents non-members from sending messages in a tenant
  CONSTRAINT messages_sender_same_tenant_fkey
    FOREIGN KEY (tenant_id, sender_id)
    REFERENCES public.memberships(tenant_id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX idx_messages_conversation_created
  ON public.messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_tenant_created
  ON public.messages(tenant_id, created_at DESC);
