import { Suspense } from "react";
import { requirePageTenantMember } from "@/lib/authorization/page-guard";
import { ListPageSkeleton } from "@/components/shared/page-skeletons";
import { ProjectsClient } from "@/features/projects/components/projects-client";
import type { Project } from "@/types/database";

async function ProjectsLoader({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, tenant, role } = await requirePageTenantMember(tenantId);

  const { data } = await supabase
    .from("projects")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  return (
    <ProjectsClient
      tenantId={tenantId}
      tenantStatus={tenant.status}
      role={role}
      initialProjects={(data ?? []) as Project[]}
    />
  );
}

export default function ProjectsPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  return (
    <Suspense fallback={<ListPageSkeleton rows={4} />}>
      <ProjectsLoader params={params} />
    </Suspense>
  );
}
