"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  Copy,
  FolderKanban,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { PlatformTenantMetadataCard } from "@/features/tenants/components/platform-tenant-metadata-card";
import { PlatformTenantRosterCard } from "@/features/tenants/components/platform-tenant-roster-card";
import { PlatformTenantOperationsCard } from "@/features/tenants/components/platform-tenant-operations-card";
import { apiRequest } from "@/lib/http/client";
import { getTenantPlan } from "@/lib/billing/plans";
import { getInitials } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type {
  PlatformAvailableUserItem,
  PlatformTenantMemberItem,
  PlatformTenantMetrics,
} from "@/features/tenants/lib/platform-data";
import type {
  OrganizationRole,
  Project,
  ProjectStatus,
  SubscriptionPlan,
  Task,
  TaskStatus,
  Tenant,
  TenantStatus,
} from "@/types/database";

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function PlatformTenantDetailClient({
  initialTenant,
  initialMembers,
  initialAvailableUsers,
  initialProjects,
  initialTasks,
  metrics,
}: {
  initialTenant: Tenant;
  initialMembers: PlatformTenantMemberItem[];
  initialAvailableUsers: PlatformAvailableUserItem[];
  initialProjects: Project[];
  initialTasks: Task[];
  metrics: PlatformTenantMetrics;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [tenant, setTenant] = useState<Tenant>(initialTenant);
  const [members, setMembers] =
    useState<PlatformTenantMemberItem[]>(initialMembers);
  const [availableUsers, setAvailableUsers] = useState<
    PlatformAvailableUserItem[]
  >(initialAvailableUsers);
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);

  const [name, setName] = useState(initialTenant.name);
  const [slug, setSlug] = useState(initialTenant.slug);
  const [savingMetadata, setSavingMetadata] = useState(false);
  const [switchingPlan, setSwitchingPlan] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [addMemberUserId, setAddMemberUserId] = useState("");
  const [addMemberRole, setAddMemberRole] =
    useState<OrganizationRole>("member");
  const [addingMember, setAddingMember] = useState(false);
  const [removeMemberTarget, setRemoveMemberTarget] =
    useState<PlatformTenantMemberItem | null>(null);
  const [removeMemberLoading, setRemoveMemberLoading] = useState(false);

  const [deleteProjectTarget, setDeleteProjectTarget] =
    useState<Project | null>(null);
  const [deleteProjectLoading, setDeleteProjectLoading] = useState(false);

  const [deleteTaskTarget, setDeleteTaskTarget] = useState<Task | null>(null);
  const [deleteTaskLoading, setDeleteTaskLoading] = useState(false);

  const currentPlan: SubscriptionPlan = getTenantPlan(tenant);
  const nextPlan: SubscriptionPlan = currentPlan === "pro" ? "free" : "pro";
  const isPro = currentPlan === "pro";
  const isActive = tenant.status === "active";
  const nextStatus: TenantStatus = isActive ? "suspended" : "active";

  const isDirty = name.trim() !== tenant.name || slug.trim() !== tenant.slug;

  const adminCount = useMemo(
    () => members.filter((m) => m.role === "admin").length,
    [members]
  );

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(tenant.id);
      setCopiedId(true);
      toast.success("Tenant ID copied", tenant.id);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Copy failed", "Could not copy tenant ID to clipboard.");
    }
  }

  async function handleSwitchPlan() {
    const previousTenant = tenant;
    setSwitchingPlan(true);
    setTenant((prev) => ({ ...prev, plan: nextPlan }));

    const res = await apiRequest<Tenant>(`/api/platform/tenants/${tenant.id}`, {
      method: "PATCH",
      body: JSON.stringify({ plan: nextPlan }),
    });
    setSwitchingPlan(false);

    if (!res.ok) {
      setTenant(previousTenant);
      toast.error("Could not update plan", res.errorMessage);
      return;
    }

    setTenant(res.data);
    toast.success(
      nextPlan === "pro" ? "Upgraded to Pro" : "Switched to Free",
      tenant.name
    );
    router.refresh();
  }

  async function handleSaveMetadata(e: React.FormEvent) {
    e.preventDefault();
    if (!isDirty) return;

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    const previousTenant = tenant;
    setSavingMetadata(true);
    setTenant((prev) => ({
      ...prev,
      name: trimmedName || prev.name,
      slug: trimmedSlug || prev.slug,
    }));

    const res = await apiRequest<Tenant>(`/api/platform/tenants/${tenant.id}`, {
      method: "PATCH",
      body: JSON.stringify({ name: trimmedName, slug: trimmedSlug }),
    });
    setSavingMetadata(false);

    if (!res.ok) {
      setTenant(previousTenant);
      toast.error("Could not update tenant", res.errorMessage);
      return;
    }

    setTenant(res.data);
    setName(res.data.name);
    setSlug(res.data.slug);
    toast.success("Tenant details updated");
    router.refresh();
  }

  async function handleToggleStatus() {
    const previousTenant = tenant;
    setStatusDialogOpen(false);
    setTenant((prev) => ({ ...prev, status: nextStatus }));

    const res = await apiRequest<Tenant>(`/api/platform/tenants/${tenant.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });

    if (!res.ok) {
      setTenant(previousTenant);
      toast.error("Could not change status", res.errorMessage);
      return;
    }

    toast.success(
      nextStatus === "suspended"
        ? "Organization suspended"
        : "Organization activated"
    );
    setTenant(res.data);
    router.refresh();
  }

  async function handleDeleteTenant() {
    setActionLoading(true);
    const res = await apiRequest(`/api/platform/tenants/${tenant.id}`, {
      method: "DELETE",
    });
    setActionLoading(false);

    if (!res.ok) {
      toast.error("Could not delete tenant", res.errorMessage);
      return;
    }

    toast.success("Organization deleted");
    router.push("/platform/tenants");
    router.refresh();
  }

  async function handleMemberRoleChange(
    member: PlatformTenantMemberItem,
    newRole: OrganizationRole
  ) {
    if (member.role === newRole) return;
    const previousMembers = members;
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m))
    );

    const res = await apiRequest(
      `/api/platform/tenants/${tenant.id}/members/${member.userId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ role: newRole }),
      }
    );

    if (!res.ok) {
      setMembers(previousMembers);
      toast.error("Could not update role", res.errorMessage);
      return;
    }

    toast.success(
      "Member role updated",
      `${member.fullName || member.email} is now ${newRole}`
    );
    router.refresh();
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!addMemberUserId) return;
    setAddingMember(true);

    const res = await apiRequest<PlatformTenantMemberItem>(
      `/api/platform/tenants/${tenant.id}/members`,
      {
        method: "POST",
        body: JSON.stringify({
          userId: addMemberUserId,
          role: addMemberRole,
        }),
      }
    );
    setAddingMember(false);

    if (!res.ok) {
      toast.error("Could not add member", res.errorMessage);
      return;
    }

    setMembers((prev) => [...prev, res.data]);
    setAvailableUsers((prev) => prev.filter((u) => u.id !== addMemberUserId));
    setAddMemberUserId("");
    setAddMemberRole("member");
    toast.success("Member added", res.data.fullName || res.data.email);
    router.refresh();
  }

  async function handleConfirmRemoveMember() {
    if (!removeMemberTarget) return;
    const targetMember = removeMemberTarget;
    setRemoveMemberLoading(true);

    const res = await apiRequest(
      `/api/platform/tenants/${tenant.id}/members/${targetMember.userId}`,
      { method: "DELETE" }
    );
    setRemoveMemberLoading(false);

    if (!res.ok) {
      toast.error("Could not remove member", res.errorMessage);
      return;
    }

    setMembers((prev) => prev.filter((m) => m.id !== targetMember.id));
    setAvailableUsers((prev) => [
      ...prev,
      {
        id: targetMember.userId,
        email: targetMember.email,
        fullName: targetMember.fullName,
      },
    ]);
    setRemoveMemberTarget(null);
    toast.success("Member removed", targetMember.fullName || targetMember.email);
    router.refresh();
  }

  async function handleToggleProjectStatus(project: Project) {
    const nextProjectStatus: ProjectStatus =
      project.status === "active" ? "archived" : "active";
    const previousProjects = projects;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id ? { ...p, status: nextProjectStatus } : p
      )
    );

    const res = await apiRequest<Project>(
      `/api/platform/tenants/${tenant.id}/projects/${project.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: nextProjectStatus }),
      }
    );

    if (!res.ok) {
      setProjects(previousProjects);
      toast.error("Could not update project", res.errorMessage);
      return;
    }

    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? res.data : p))
    );
    toast.success(
      nextProjectStatus === "archived"
        ? "Project archived"
        : "Project restored",
      project.name
    );
    router.refresh();
  }

  async function handleConfirmDeleteProject() {
    if (!deleteProjectTarget) return;
    const targetProject = deleteProjectTarget;
    setDeleteProjectLoading(true);

    const res = await apiRequest(
      `/api/platform/tenants/${tenant.id}/projects/${targetProject.id}`,
      { method: "DELETE" }
    );
    setDeleteProjectLoading(false);

    if (!res.ok) {
      toast.error("Could not delete project", res.errorMessage);
      return;
    }

    setProjects((prev) => prev.filter((p) => p.id !== targetProject.id));
    setTasks((prev) => prev.filter((t) => t.project_id !== targetProject.id));
    setDeleteProjectTarget(null);
    toast.success("Project deleted", targetProject.name);
    router.refresh();
  }

  async function handleUpdateTask(
    task: Task,
    updates: { status?: TaskStatus; assigned_to?: string | null }
  ) {
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t))
    );

    const res = await apiRequest<Task>(
      `/api/platform/tenants/${tenant.id}/tasks/${task.id}`,
      {
        method: "PATCH",
        body: JSON.stringify(updates),
      }
    );

    if (!res.ok) {
      setTasks(previousTasks);
      toast.error("Could not update task", res.errorMessage);
      return;
    }

    setTasks((prev) => prev.map((t) => (t.id === task.id ? res.data : t)));
    toast.success("Task updated", task.title);
    router.refresh();
  }

  async function handleConfirmDeleteTask() {
    if (!deleteTaskTarget) return;
    const targetTask = deleteTaskTarget;
    setDeleteTaskLoading(true);

    const res = await apiRequest(
      `/api/platform/tenants/${tenant.id}/tasks/${targetTask.id}`,
      { method: "DELETE" }
    );
    setDeleteTaskLoading(false);

    if (!res.ok) {
      toast.error("Could not delete task", res.errorMessage);
      return;
    }

    setTasks((prev) => prev.filter((t) => t.id !== targetTask.id));
    setDeleteTaskTarget(null);
    toast.success("Task deleted", targetTask.title);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/platform/tenants"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to tenants
        </Link>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border/80 bg-card p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <div
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-xl border text-sm font-semibold",
                isPro
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border/70 bg-secondary/70 text-secondary-foreground"
              )}
            >
              {getInitials(tenant.name)}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
                  {tenant.name}
                </h1>
                <Badge variant={isActive ? "success" : "destructive"}>
                  <span
                    className={`size-1.5 rounded-full ${
                      isActive ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  {tenant.status}
                </Badge>
                <Badge
                  variant={isPro ? "default" : "secondary"}
                  className="gap-1"
                >
                  {isPro && <Sparkles className="size-3" />}
                  {isPro ? "Pro" : "Free"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="truncate font-mono text-[11px]">
                  /{tenant.slug}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => void handleCopyId()}
                  title={`Copy ID: ${tenant.id}`}
                  className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] transition-colors hover:bg-muted hover:text-foreground"
                >
                  <span>{tenant.id.slice(0, 8)}…</span>
                  {copiedId ? (
                    <Check className="size-3 text-emerald-500" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="size-3" />
                  Created {formatShortDate(tenant.created_at)}
                </span>
                {isPro && tenant.plan_expires_at && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-primary/90">
                      Pro cycle:{" "}
                      {tenant.plan_started_at
                        ? `${formatShortDate(tenant.plan_started_at)} – `
                        : "Until "}
                      {formatShortDate(tenant.plan_expires_at)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={switchingPlan}
              className="w-full gap-1.5 sm:w-auto"
              onClick={() => void handleSwitchPlan()}
            >
              <Sparkles className="size-3.5" />
              {switchingPlan
                ? "Updating..."
                : isPro
                  ? "Switch to Free"
                  : "Upgrade to Pro"}
            </Button>
            <Button
              type="button"
              variant={isActive ? "outline" : "default"}
              size="sm"
              className="w-full gap-1.5 sm:w-auto"
              onClick={() => setStatusDialogOpen(true)}
            >
              {isActive ? (
                <>
                  <PauseCircle className="size-3.5" />
                  Suspend Tenant
                </>
              ) : (
                <>
                  <PlayCircle className="size-3.5" />
                  Activate Tenant
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Members"
          value={members.length}
          sub={`${adminCount} ${adminCount === 1 ? "admin" : "admins"}`}
          icon={Users}
        />
        <StatCard
          label="Projects"
          value={projects.length}
          icon={FolderKanban}
        />
        <StatCard label="Tasks" value={tasks.length} icon={CheckSquare} />
        <StatCard
          label="Messages"
          value={metrics.messageCount}
          icon={MessageSquare}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PlatformTenantMetadataCard
          name={name}
          slug={slug}
          isDirty={isDirty}
          saving={savingMetadata}
          onNameChange={setName}
          onSlugChange={setSlug}
          onSubmit={handleSaveMetadata}
          onReset={() => {
            setName(tenant.name);
            setSlug(tenant.slug);
          }}
        />

        <PlatformTenantRosterCard
          members={members}
          availableUsers={availableUsers}
          adminCount={adminCount}
          addMemberUserId={addMemberUserId}
          addMemberRole={addMemberRole}
          addingMember={addingMember}
          onAddMemberUserIdChange={setAddMemberUserId}
          onAddMemberRoleChange={setAddMemberRole}
          onAddMember={handleAddMember}
          onRoleChange={(m, role) => void handleMemberRoleChange(m, role)}
          onRequestRemoveMember={setRemoveMemberTarget}
        />
      </div>

      <PlatformTenantOperationsCard
        projects={projects}
        tasks={tasks}
        members={members}
        onToggleProjectStatus={(p) => void handleToggleProjectStatus(p)}
        onRequestDeleteProject={setDeleteProjectTarget}
        onUpdateTask={(t, updates) => void handleUpdateTask(t, updates)}
        onRequestDeleteTask={setDeleteTaskTarget}
      />

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
          <CardDescription>
            Irreversible platform actions for this organization.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-medium">Delete organization</p>
            <p className="text-xs text-muted-foreground">
              Permanently remove &ldquo;{tenant.name}&rdquo; and all of its
              projects, tasks, conversations, and memberships.
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="w-full shrink-0 gap-1.5 sm:w-auto"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 className="size-3.5" />
            Delete organization
          </Button>
        </CardContent>
      </Card>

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
        onConfirm={handleDeleteTenant}
        onCancel={() => {
          if (!actionLoading) setDeleteDialogOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(removeMemberTarget)}
        title="Remove member from organization"
        description={
          removeMemberTarget
            ? `Remove "${removeMemberTarget.fullName || removeMemberTarget.email}" from "${tenant.name}"?`
            : ""
        }
        confirmLabel="Remove member"
        loading={removeMemberLoading}
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => {
          if (!removeMemberLoading) setRemoveMemberTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteProjectTarget)}
        title="Delete project"
        description={
          deleteProjectTarget
            ? `Permanently delete project "${deleteProjectTarget.name}" and all of its tasks?`
            : ""
        }
        confirmLabel="Delete project"
        loading={deleteProjectLoading}
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => {
          if (!deleteProjectLoading) setDeleteProjectTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTaskTarget)}
        title="Delete task"
        description={
          deleteTaskTarget
            ? `Permanently delete task "${deleteTaskTarget.title}"?`
            : ""
        }
        confirmLabel="Delete task"
        loading={deleteTaskLoading}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => {
          if (!deleteTaskLoading) setDeleteTaskTarget(null);
        }}
      />
    </div>
  );
}
