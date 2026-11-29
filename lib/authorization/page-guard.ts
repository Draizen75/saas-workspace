import { cache } from "react";
import { redirect } from "next/navigation";
import {
  requireTenantMember,
  type TenantAuthContext,
} from "@/lib/authorization/rbac";

const cachedRequireTenantMember = cache(
  async (tenantId: string): Promise<TenantAuthContext> => {
    return requireTenantMember(tenantId);
  }
);

/**
 * Page/Layout guard that verifies tenant membership and cleanly redirects
 * unauthorized users to /workspace without throwing an unhandled error in
 * parallel-rendered Server Components. Deduplicated per-request via React cache.
 */
export async function requirePageTenantMember(
  tenantId: string
): Promise<TenantAuthContext> {
  try {
    return await cachedRequireTenantMember(tenantId);
  } catch {
    redirect("/workspace");
  }
}
