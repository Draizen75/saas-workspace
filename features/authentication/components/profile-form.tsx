"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  LogOut,
  Shield,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useToast } from "@/components/shared/toast-provider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { OrganizationRole, TenantStatus } from "@/types/database";

export interface ProfileMembershipItem {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  tenantStatus: TenantStatus;
  role: OrganizationRole;
}

function getInitials(value: string): string {
  const parts = value.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return value.slice(0, 2).toUpperCase();
}

export function ProfileForm({
  userId,
  email,
  initialFullName,
  createdAt,
  isSuperAdmin,
  memberships,
}: {
  userId: string;
  email: string;
  initialFullName: string;
  createdAt: string;
  isSuperAdmin: boolean;
  memberships: ProfileMembershipItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState(initialFullName);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDedicatedSuperAdmin = isSuperAdmin && memberships.length === 0;
  const backHref = isDedicatedSuperAdmin ? "/platform" : "/workspace";
  const backLabel = isDedicatedSuperAdmin
    ? "Back to Platform Console"
    : "Back to Workspaces";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage("Profile updated.");

    const supabase = createClient();
    const { error: updateErr } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim() })
      .eq("id", userId);

    if (updateErr) {
      setMessage(null);
      setError(updateErr.message);
      toast.error("Could not update profile", updateErr.message);
      return;
    }

    toast.success("Profile updated");
    router.refresh();
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const displayName = fullName.trim() || email || "User";

  return (
    <div className="min-h-screen bg-muted/25">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href={backHref}
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          >
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground">
              SW
            </div>
            <span>SaaS Workspace</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {isSuperAdmin && (
              <Link href="/platform">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Shield className="size-3.5" />
                  <span className="hidden sm:inline">Platform Console</span>
                </Button>
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleSignOut}
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          {backLabel}
        </Link>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_0_rgb(0_0_0_/_0.03)] sm:flex-row sm:items-center">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
              {getInitials(displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-lg font-semibold tracking-[-0.02em]">
                  {displayName}
                </h1>
                {isSuperAdmin && (
                  <Badge className="gap-1">
                    <Shield className="size-3" />
                    super_admin
                  </Badge>
                )}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {email} · Joined {new Date(createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
            <Badge variant="outline" className="tabular-nums">
              {memberships.length}{" "}
              {memberships.length === 1 ? "organization" : "organizations"}
            </Badge>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>
                Manage your account information across all organizations.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-email">Email</Label>
                  <Input id="profile-email" value={email} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="profile-id">Account ID</Label>
                  <Input
                    id="profile-id"
                    value={userId}
                    disabled
                    className="font-mono text-xs"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                    {error}
                  </div>
                )}
                {message && (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                    {message}
                  </div>
                )}

                <Button type="submit">Save changes</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="size-4" />
                Roles &amp; Organizations
              </CardTitle>
              <CardDescription>
                Your assigned permissions across the platform and workspaces.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isSuperAdmin && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/25 bg-accent/60 p-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-accent-foreground">
                      Platform Super Admin
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Full governance over all tenants and global users.
                    </p>
                  </div>
                  <Link href="/platform" className="shrink-0">
                    <Button size="xs" variant="outline">
                      Open
                    </Button>
                  </Link>
                </div>
              )}

              {memberships.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center">
                  <p className="text-xs font-medium">
                    No organization memberships yet
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {isSuperAdmin
                      ? "You operate at the platform level without joining an organization."
                      : "Create an organization or ask an Admin to invite your email."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/70 rounded-lg border border-border/70">
                  {memberships.map((m) => (
                    <Link
                      key={m.tenantId}
                      href={`/workspace/${m.tenantId}`}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {m.tenantName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          @{m.tenantSlug} · {m.tenantStatus}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant={m.role === "admin" ? "default" : "secondary"}
                        >
                          {m.role}
                        </Badge>
                        <ArrowRight className="size-3.5 text-muted-foreground" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
