"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckSquare,
  FolderKanban,
  MessageSquare,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { PaginationControls } from "@/components/shared/pagination-controls";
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
import { StatCard } from "@/components/shared/stat-card";
import { useToast } from "@/components/shared/toast-provider";
import { getTenantPlan } from "@/lib/billing/plans";
import type {
  PlatformTenantMemberItem,
  PlatformTenantMetrics,
} from "@/features/tenants/lib/platform-data";
import type { SubscriptionPlan, Tenant, TenantStatus } from "@/types/database";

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
  const { toast } = useToast();
  const [tenant, setTenant] = useState<Tenant>(initialTenant);
  const [name, setName] = useState(initialTenant.name);
  const [slug, setSlug] = useState(initialTenant.slug);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [rosterPage, setRosterPage] = useState(1);
  const rosterPageSize = 10;

  const currentPlan: SubscriptionPlan = getTenantPlan(tenant);
  const nextPlan: SubscriptionPlan = currentPlan === "pro" ? "free" : "pro";

  async function handleSwitchPlan() {
    const previousTenant = tenant;
    setTenant((prev) => ({ ...prev, plan: nextPlan }));

    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: nextPlan }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTenant(previousTenant);
        toast.error(
          "Could not update plan",
          payload?.error?.message ?? "Request failed"
        );
        return;
      }

      setTenant(payload.data as Tenant);
      toast.success(
        nextPlan === "pro" ? "Upgraded to Pro" : "Switched to Free",
        tenant.name
      );
      router.refresh();
    } catch {
      setTenant(previousTenant);
      toast.error("Network error", "Could not update subscription plan.");
    }
  }

  const nextStatus: TenantStatus =
    tenant.status === "active" ? "suspended" : "active";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const previousTenant = tenant;
    setTenant((prev) => ({
      ...prev,
      name: name.trim() || prev.name,
      slug: slug.trim() || prev.slug,
    }));

    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update tenant";
        setTenant(previousTenant);
        toast.error("Could not update tenant", msg);
        return;
      }

      setTenant(payload.data as Tenant);
      toast.success("Tenant details updated");
      router.refresh();
    } catch {
      setTenant(previousTenant);
      toast.error("Network error", "Could not update tenant.");
    }
  }

  async function handleToggleStatus() {
    const previousTenant = tenant;
    setStatusDialogOpen(false);
    setTenant((prev) => ({ ...prev, status: nextStatus }));

    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to change tenant status";
        setTenant(previousTenant);
        toast.error("Could not change status", msg);
        return;
      }
      toast.success(
        nextStatus === "suspended" ? "Organization suspended" : "Organization activated"
      );
      setTenant(payload.data as Tenant);
      router.refresh();
    } catch {
      setTenant(previousTenant);
      toast.error("Network error", "Could not update tenant status.");
    }
  }

  async function handleDelete() {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "DELETE",
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(
          "Could not delete tenant",
          payload?.error?.message ?? "Failed to delete tenant"
        );
        return;
      }
      toast.success("Organization deleted");
      router.push("/platform/tenants");
      router.refresh();
    } catch {
      toast.error("Network error", "Could not delete tenant.");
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
              <h1 className="text-2xl font-semibold tracking-[-0.02em]">
                {tenant.name}
              </h1>
              <Badge
                variant={tenant.status === "active" ? "success" : "destructive"}
              >
                {tenant.status}
              </Badge>
              <Badge
                variant={currentPlan === "pro" ? "default" : "secondary"}
                className="gap-1"
              >
                {currentPlan === "pro" && <Sparkles className="size-3" />}
                {currentPlan === "pro" ? "Pro" : "Free"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              /{tenant.slug} · {tenant.id}
              {currentPlan === "pro" && tenant.plan_expires_at && (
                <span>
                  {" "}
                  · Pro cycle:{" "}
                  {tenant.plan_started_at
                    ? `${new Date(tenant.plan_started_at).toLocaleDateString()} – `
                    : "Until "}
                  {new Date(tenant.plan_expires_at).toLocaleDateString()}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => void handleSwitchPlan()}
            >
              <Sparkles className="size-3.5" />
              {currentPlan === "pro" ? "Set Free" : "Upgrade to Pro"}
            </Button>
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Members"
          value={metrics.memberCount}
          icon={Users}
        />
        <StatCard
          label="Projects"
          value={metrics.projectCount}
          icon={FolderKanban}
        />
        <StatCard
          label="Tasks"
          value={metrics.taskCount}
          icon={CheckSquare}
        />
        <StatCard
          label="Messages"
          value={metrics.messageCount}
          icon={MessageSquare}
        />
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
              <Button type="submit">Save changes</Button>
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
          <CardContent className="p-0">
            {members.length === 0 ? (
              <p className="px-6 py-6 text-sm text-muted-foreground">
                No members in this tenant.
              </p>
            ) : (
              <>
                <div className="divide-y px-6">
                  {(() => {
                    const totalPages = Math.max(
                      1,
                      Math.ceil(members.length / rosterPageSize)
                    );
                    const safePage = Math.min(rosterPage, totalPages);
                    return members.slice(
                      (safePage - 1) * rosterPageSize,
                      safePage * rosterPageSize
                    );
                  })().map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {m.fullName || m.email || m.userId}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {m.email}
                        </p>
                      </div>
                      <Badge
                        variant={m.role === "admin" ? "default" : "secondary"}
                      >
                        {m.role}
                      </Badge>
                    </div>
                  ))}
                </div>
                <PaginationControls
                  currentPage={rosterPage}
                  totalItems={members.length}
                  pageSize={rosterPageSize}
                  onPageChange={setRosterPage}
                  itemLabel="members"
                />
              </>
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
