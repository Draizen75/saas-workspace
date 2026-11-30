import { Suspense } from "react";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { Skeleton } from "@/components/ui/skeleton";
import { InviteAcceptClient } from "@/features/invitations/components/invite-accept-client";

interface InvitePageProps {
  searchParams: Promise<{ token?: string }>;
}

function InviteSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <Skeleton className="mx-auto h-7 w-36 rounded-md" />
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
          <Skeleton className="mx-auto h-11 w-11 rounded-full" />
          <Skeleton className="mx-auto h-6 w-48" />
          <Skeleton className="mx-auto h-4 w-64 max-w-full" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}

async function InviteLoader({ searchParams }: InvitePageProps) {
  const [{ token }, auth] = await Promise.all([
    searchParams,
    getAuthenticatedUser(),
  ]);

  return (
    <InviteAcceptClient
      token={typeof token === "string" ? token : ""}
      userEmail={auth?.user.email ?? null}
    />
  );
}

export default function InvitePage({ searchParams }: InvitePageProps) {
  return (
    <Suspense fallback={<InviteSkeleton />}>
      <InviteLoader searchParams={searchParams} />
    </Suspense>
  );
}
