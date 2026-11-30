import { requireAuth, type AuthContext } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/errors/app-error";
import type { OrganizationRole, Tenant } from "@/types/database";

export interface TenantAuthContext extends AuthContext {
  tenant: Tenant;
  role: OrganizationRole;
}

interface MembershipRow {
  tenant: Tenant | Tenant[] | null;
  role: { name: OrganizationRole } | { name: OrganizationRole }[] | null;
}

function unwrapSingle<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

/**
 * Verifies the user is authenticated AND holds a membership in `tenantId`.
 * Role is resolved strictly from the database `memberships` record.
 */
export async function requireTenantMember(
  tenantId: string
): Promise<TenantAuthContext> {
  const auth = await requireAuth();

  const { data, error } = await auth.supabase
    .from("memberships")
    .select(
      `
      tenant:tenants (
        id,
        name,
        slug,
        status,
        plan,
        plan_started_at,
        plan_expires_at,
        plan_updated_at,
        created_at,
        updated_at
      ),
      role:roles (
        name
      )
    `
    )
    .eq("tenant_id", tenantId)
    .eq("user_id", auth.user.id)
    .maybeSingle<MembershipRow>();

  if (error) {
    throw error;
  }

  const tenant = unwrapSingle(data?.tenant ?? null);
  const roleRow = unwrapSingle(data?.role ?? null);

  if (!data || !tenant || !roleRow) {
    throw new ForbiddenError("You do not have access to this organization");
  }

  return {
    ...auth,
    tenant,
    role: roleRow.name,
  };
}

/**
 * Verifies the user is a member of `tenantId` AND the tenant is active.
 * Use for write/mutation operations available to regular members.
 */
export async function requireActiveTenantMember(
  tenantId: string
): Promise<TenantAuthContext> {
  const ctx = await requireTenantMember(tenantId);
  if (ctx.tenant.status !== "active") {
    throw new ForbiddenError("This organization is currently suspended");
  }
  return ctx;
}

/**
 * Verifies the user is an `admin` of `tenantId`.
 */
export async function requireTenantAdmin(
  tenantId: string
): Promise<TenantAuthContext> {
  const ctx = await requireTenantMember(tenantId);
  if (ctx.role !== "admin") {
    throw new ForbiddenError("Organization administrator permissions required");
  }
  return ctx;
}

/**
 * Verifies the user is an `admin` of `tenantId` AND the tenant is active.
 * Use for administrative mutations inside an organization.
 */
export async function requireActiveTenantAdmin(
  tenantId: string
): Promise<TenantAuthContext> {
  const ctx = await requireTenantAdmin(tenantId);
  if (ctx.tenant.status !== "active") {
    throw new ForbiddenError("This organization is currently suspended");
  }
  return ctx;
}

/**
 * Verifies the authenticated user holds the platform-wide `super_admin` role
 * in `platform_roles` (completely separate from organization memberships).
 */
export async function requireSuperAdmin(): Promise<AuthContext> {
  const auth = await requireAuth();

  const { data, error } = await auth.supabase
    .from("platform_roles")
    .select("role")
    .eq("user_id", auth.user.id)
    .eq("role", "super_admin")
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new ForbiddenError("Platform Super Admin permissions required");
  }

  return auth;
}
