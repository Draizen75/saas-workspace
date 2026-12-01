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
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { useToast } from "@/components/shared/toast-provider";
import { getInitials } from "@/lib/utils/format";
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
  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isDedicatedSuperAdmin = isSuperAdmin && memberships.length === 0;
  const backHref = isDedicatedSuperAdmin ? "/platform" : "/workspace";
  const backLabel = isDedicatedSuperAdmin
    ? "Back to Platform Console"
    : "Back to Workspaces";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      toast.error(
        "Invalid full name",
        "Full name must be between 2 and 100 characters."
      );
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({ full_name: trimmedName })
        .eq("id", userId);

      if (updateErr) {
        toast.error("Could not update profile", updateErr.message);
        return;
      }

      toast.success("Profile updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (deleteConfirmText.trim() !== "DELETE") {
      setDeleteError('Type "DELETE" to confirm permanent account deletion.');
      return;
    }

    setDeletingAccount(true);
    setDeleteError(null);

    try {
      const response = await fetch("/api/profile/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmText.trim() }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message ?? "Failed to delete account.";
        setDeleteError(message);
        return;
      }

      setShowDeleteModal(false);
      toast.success("Account deleted", "Your account has been permanently removed.");
      router.push("/login");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting account.");
    } finally {
      setDeletingAccount(false);
    }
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
            <BrandLogo size={28} />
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
                    minLength={2}
                    maxLength={100}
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

                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving ? "Saving..." : "Save changes"}
                </Button>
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

        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="size-4" />
              Danger Zone
            </CardTitle>
            <CardDescription>
              Permanently delete your account, profile, and workspace
              memberships. This action cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                If you are the sole admin of an organization with other members,
                transfer admin ownership first.
              </p>
              <Button
                type="button"
                variant="destructive"
                className="w-full shrink-0 sm:w-auto"
                onClick={() => {
                  setDeleteConfirmText("");
                  setDeleteError(null);
                  setShowDeleteModal(true);
                }}
              >
                <Trash2 className="mr-1.5 size-3.5" />
                Delete account
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>

      <ModalDialog
        open={showDeleteModal}
        title="Delete Account"
        onClose={() => {
          if (!deletingAccount) {
            setShowDeleteModal(false);
            setDeleteError(null);
          }
        }}
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This will permanently delete <span className="font-medium text-foreground">{email}</span> and
            remove your access from all organizations.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="delete-account-confirm">
              Type <span className="font-mono font-semibold text-foreground">DELETE</span> to confirm
            </Label>
            <Input
              id="delete-account-confirm"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              disabled={deletingAccount}
              required
              autoFocus
            />
          </div>

          {deleteError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {deleteError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deletingAccount}
              onClick={() => {
                setShowDeleteModal(false);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={deletingAccount || deleteConfirmText.trim() !== "DELETE"}
            >
              {deletingAccount ? "Deleting..." : "Permanently Delete Account"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
