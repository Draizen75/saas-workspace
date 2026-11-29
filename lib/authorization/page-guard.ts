import { redirect } from "next/navigation";
import {
  requireTenantMember,
  type TenantAuthContext,
} from "@/lib/authorization/rbac";

/**
 * Page/Layout guard that verifies tenant membership and cleanly redirects
 * unauthorized users to /workspace without throwing an unhandled error in
 * parallel-rendered Server Components.
 */
export async function requirePageTenantMember(
  tenantId: string
): Promise<TenantAuthContext> {
  try {
    return await requireTenantMember(tenantId);
  } catch {
    redirect("/workspace");
  }
}
