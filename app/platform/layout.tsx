import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/authorization/rbac";
import { PlatformShell } from "@/components/layout/platform-shell";
import { ShellSkeleton } from "@/components/shared/page-skeletons";

export const instant = false;

async function PlatformLayoutGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    redirect("/workspace");
  }

  const { count } = await ctx.supabase
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.user.id);

  return (
    <PlatformShell
      userEmail={ctx.user.email ?? ""}
      hasWorkspaces={Boolean(count && count > 0)}
    >
      {children}
    </PlatformShell>
  );
}

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <PlatformLayoutGuard>{children}</PlatformLayoutGuard>
    </Suspense>
  );
}
