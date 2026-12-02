import { Suspense } from "react";
import { loadPlatformAuditLogs } from "@/features/tenants/lib/platform-data";
import { PlatformAuditClient } from "@/features/tenants/components/platform-audit-client";
import { PlatformAuditSkeleton } from "@/components/shared/page-skeletons";

export const instant = false;

async function PlatformAuditLoader() {
  const { logs } = await loadPlatformAuditLogs();
  return <PlatformAuditClient initialLogs={logs} />;
}

export default function PlatformAuditPage() {
  return (
    <Suspense fallback={<PlatformAuditSkeleton rows={8} />}>
      <PlatformAuditLoader />
    </Suspense>
  );
}
