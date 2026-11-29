import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth/session";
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
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading profile...
        </div>
      }
    >
      <ProfileLoader />
    </Suspense>
  );
}
