import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth/session";
import { FormPageSkeleton } from "@/components/shared/page-skeletons";
import { ProfileForm } from "@/features/authentication/components/profile-form";

export const instant = false;

async function ProfileLoader() {
  const current = await getCurrentUserProfile();
  if (!current) {
    redirect("/login");
  }

  return (
    <ProfileForm
      userId={current.user.id}
      email={current.user.email ?? ""}
      initialFullName={current.profile?.full_name ?? ""}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-xl px-4 py-10">
          <FormPageSkeleton />
        </div>
      }
    >
      <ProfileLoader />
    </Suspense>
  );
}
