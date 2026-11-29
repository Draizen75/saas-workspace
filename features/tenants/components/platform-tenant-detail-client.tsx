"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckSquare,
  FolderKanban,
  MessageSquare,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type {
  PlatformTenantMemberItem,
  PlatformTenantMetrics,
} from "@/features/tenants/lib/platform-data";
import type { Tenant, TenantStatus } from "@/types/database";

export function PlatformTenantDetailClient({
  initialTenant,
  members,
  metrics,
}: {
  initialTenant: Tenant;
  members: PlatformTenantMemberItem[];
  metrics: PlatformTenantMetrics;
}) {
  const router = useRouter();
  const [tenant, setTenant] = useState<Tenant>(initialTenant);
  const [name, setName] = useState(initialTenant.name);
  const [slug, setSlug] = useState(initialTenant.slug);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const nextStatus: TenantStatus =
    tenant.status === "active" ? "suspended" : "active";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to update tenant");
        return;
      }

      setTenant(payload.data as Tenant);
      setMessage("Tenant details updated.");
      router.refresh();
    } catch {
      setError("Network error while updating tenant");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus() {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to change tenant status");
        return;
      }
      setTenant(payload.data as Tenant);
      setStatusDialogOpen(false);
      router.refresh();
    } catch {
      setError("Network error while updating status");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDelete() {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to delete tenant");
        return;
      }
      router.push("/platform/tenants");
      router.refresh();
    } catch {
      setError("Network error while deleting tenant");
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/platform/tenants"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to tenants
        </Link>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {tenant.name}
              </h1>
              <Badge
                variant={tenant.status === "active" ? "success" : "destructive"}
              >
                {tenant.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              /{tenant.slug} · {tenant.id}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={tenant.status === "active" ? "outline" : "default"}
              size="sm"
              onClick={() => setStatusDialogOpen(true)}
            >
              {tenant.status === "active" ? "Suspend Tenant" : "Activate Tenant"}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="gap-1.5"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
          {message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Members
            </CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{metrics.memberCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Projects
            </CardTitle>
            <FolderKanban className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{metrics.projectCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tasks
            </CardTitle>
            <CheckSquare className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{metrics.taskCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Messages
            </CardTitle>
            <MessageSquare className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{metrics.messageCount}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organization Metadata</CardTitle>
            <CardDescription>
              Update tenant name or slug at the platform level.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="platform-tenant-name">Name</Label>
                <Input
                  id="platform-tenant-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="platform-tenant-slug">
                  Workspace handle (slug)
                </Label>
                <Input
                  id="platform-tenant-slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  required
                />
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Organization Roster ({members.length})</CardTitle>
            <CardDescription>
              Members and roles belonging to this tenant.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No members in this tenant.
              </p>
            ) : (
              members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {m.fullName || m.email || m.userId}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {m.email}
                    </p>
                  </div>
                  <Badge variant={m.role === "admin" ? "default" : "secondary"}>
                    {m.role}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={statusDialogOpen}
        title={
          nextStatus === "suspended"
            ? "Suspend organization"
            : "Activate organization"
        }
        description={
          nextStatus === "suspended"
            ? `Suspend "${tenant.name}"? Members will be blocked from creating or editing data until reactivated.`
            : `Reactivate "${tenant.name}"?`
        }
        confirmLabel={nextStatus === "suspended" ? "Suspend" : "Activate"}
        loading={actionLoading}
        onConfirm={handleToggleStatus}
        onCancel={() => setStatusDialogOpen(false)}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete organization"
        description={`Permanently delete "${tenant.name}" and all of its projects, tasks, memberships, and messages? This cannot be undone.`}
        confirmLabel="Delete tenant"
        loading={actionLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
