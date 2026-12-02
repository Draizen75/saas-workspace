"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  Copy,
  FolderKanban,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { formatRelativeTime, getInitials } from "@/lib/utils/format";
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
  TaskPriority,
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

const PRIORITY_VARIANTS: Record<
  TaskPriority,
  "destructive" | "warning" | "secondary"
> = {
  high: "destructive",
  medium: "warning",
  low: "secondary",
};

const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  done: "Done",
};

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
  const [addMemberUserId, setAddMemberUserId] = useState("");
  const [addMemberRole, setAddMemberRole] =
    useState<OrganizationRole>("member");
  const [addingMember, setAddingMember] = useState(false);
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

  // Roster state
  const [memberQuery, setMemberQuery] = useState("");
  const [rosterPage, setRosterPage] = useState(1);
  const rosterPageSize = 8;
  const [removeMemberTarget, setRemoveMemberTarget] =
    useState<PlatformTenantMemberItem | null>(null);
  const [removeMemberLoading, setRemoveMemberLoading] = useState(false);

  // Workspace operations (Projects & Tasks) state
  const [opsTab, setOpsTab] = useState<"projects" | "tasks">("projects");
  const [projectQuery, setProjectQuery] = useState("");
  const [projectPage, setProjectPage] = useState(1);
  const [deleteProjectTarget, setDeleteProjectTarget] =
    useState<Project | null>(null);
  const [deleteProjectLoading, setDeleteProjectLoading] = useState(false);

  const [taskQuery, setTaskQuery] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState<"all" | TaskStatus>(
    "all"
  );
  const [taskProjectFilter, setTaskProjectFilter] = useState<string>("all");
  const [taskPage, setTaskPage] = useState(1);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<Task | null>(null);
  const [deleteTaskLoading, setDeleteTaskLoading] = useState(false);
  const opsPageSize = 8;

  const currentPlan: SubscriptionPlan = getTenantPlan(tenant);
  const nextPlan: SubscriptionPlan = currentPlan === "pro" ? "free" : "pro";
  const isPro = currentPlan === "pro";
  const isActive = tenant.status === "active";
  const nextStatus: TenantStatus = isActive ? "suspended" : "active";

  const isDirty =
    name.trim() !== tenant.name || slug.trim() !== tenant.slug;

  const adminCount = useMemo(
    () => members.filter((m) => m.role === "admin").length,
    [members]
  );

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.userId, m.fullName || m.email || m.userId);
    }
    return map;
  }, [members]);

  const taskCountsByProject = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      map.set(t.project_id, (map.get(t.project_id) ?? 0) + 1);
    }
    return map;
  }, [tasks]);

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [members, memberQuery]);

  const totalRosterPages = Math.max(
    1,
    Math.ceil(filteredMembers.length / rosterPageSize)
  );
  const safeRosterPage = Math.min(rosterPage, totalRosterPages);
  const paginatedMembers = filteredMembers.slice(
    (safeRosterPage - 1) * rosterPageSize,
    safeRosterPage * rosterPageSize
  );

  const filteredProjects = useMemo(() => {
    const q = projectQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
    );
  }, [projects, projectQuery]);

  const totalProjectPages = Math.max(
    1,
    Math.ceil(filteredProjects.length / opsPageSize)
  );
  const safeProjectPage = Math.min(projectPage, totalProjectPages);
  const paginatedProjects = filteredProjects.slice(
    (safeProjectPage - 1) * opsPageSize,
    safeProjectPage * opsPageSize
  );

  const filteredTasks = useMemo(() => {
    const q = taskQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (taskStatusFilter !== "all" && t.status !== taskStatusFilter) {
        return false;
      }
      if (
        taskProjectFilter !== "all" &&
        t.project_id !== taskProjectFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [tasks, taskQuery, taskStatusFilter, taskProjectFilter]);

  const totalTaskPages = Math.max(
    1,
    Math.ceil(filteredTasks.length / opsPageSize)
  );
  const safeTaskPage = Math.min(taskPage, totalTaskPages);
  const paginatedTasks = filteredTasks.slice(
    (safeTaskPage - 1) * opsPageSize,
    safeTaskPage * opsPageSize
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
    } finally {
      setSwitchingPlan(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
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

    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, slug: trimmedSlug }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update tenant";
        setTenant(previousTenant);
        toast.error("Could not update tenant", msg);
        return;
      }

      const updated = payload.data as Tenant;
      setTenant(updated);
      setName(updated.name);
      setSlug(updated.slug);
      toast.success("Tenant details updated");
      router.refresh();
    } catch {
      setTenant(previousTenant);
      toast.error("Network error", "Could not update tenant.");
    } finally {
      setSavingMetadata(false);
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
        nextStatus === "suspended"
          ? "Organization suspended"
          : "Organization activated"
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

  async function handleMemberRoleChange(
    member: PlatformTenantMemberItem,
    newRole: OrganizationRole
  ) {
    if (member.role === newRole) return;
    const previousMembers = members;
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m))
    );

    try {
      const res = await fetch(
        `/api/platform/tenants/${tenant.id}/members/${member.userId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMembers(previousMembers);
        toast.error(
          "Could not update role",
          payload?.error?.message ?? "Failed to update member role"
        );
        return;
      }

      toast.success(
        "Member role updated",
        `${member.fullName || member.email} is now ${newRole}`
      );
      router.refresh();
    } catch {
      setMembers(previousMembers);
      toast.error("Network error", "Could not update member role.");
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!addMemberUserId) return;
    setAddingMember(true);

    try {
      const res = await fetch(`/api/platform/tenants/${tenant.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: addMemberUserId,
          role: addMemberRole,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not add member",
          payload?.error?.message ?? "Failed to add member"
        );
        return;
      }

      const created = payload.data as PlatformTenantMemberItem;
      setMembers((prev) => [...prev, created]);
      setAvailableUsers((prev) =>
        prev.filter((u) => u.id !== addMemberUserId)
      );
      setAddMemberUserId("");
      setAddMemberRole("member");
      toast.success("Member added", created.fullName || created.email);
      router.refresh();
    } catch {
      toast.error("Network error", "Could not add member.");
    } finally {
      setAddingMember(false);
    }
  }

  async function handleConfirmRemoveMember() {
    if (!removeMemberTarget) return;
    const targetMember = removeMemberTarget;
    setRemoveMemberLoading(true);

    try {
      const res = await fetch(
        `/api/platform/tenants/${tenant.id}/members/${targetMember.userId}`,
        { method: "DELETE" }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not remove member",
          payload?.error?.message ?? "Failed to remove member"
        );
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
      toast.success(
        "Member removed",
        targetMember.fullName || targetMember.email
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Could not remove member.");
    } finally {
      setRemoveMemberLoading(false);
    }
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

    try {
      const res = await fetch(
        `/api/platform/tenants/${tenant.id}/projects/${project.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextProjectStatus }),
        }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProjects(previousProjects);
        toast.error(
          "Could not update project",
          payload?.error?.message ?? "Failed to update project"
        );
        return;
      }

      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? (payload.data as Project) : p))
      );
      toast.success(
        nextProjectStatus === "archived"
          ? "Project archived"
          : "Project restored",
        project.name
      );
      router.refresh();
    } catch {
      setProjects(previousProjects);
      toast.error("Network error", "Could not update project.");
    }
  }

  async function handleConfirmDeleteProject() {
    if (!deleteProjectTarget) return;
    const targetProject = deleteProjectTarget;
    setDeleteProjectLoading(true);

    try {
      const res = await fetch(
        `/api/platform/tenants/${tenant.id}/projects/${targetProject.id}`,
        { method: "DELETE" }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not delete project",
          payload?.error?.message ?? "Failed to delete project"
        );
        return;
      }

      setProjects((prev) => prev.filter((p) => p.id !== targetProject.id));
      setTasks((prev) =>
        prev.filter((t) => t.project_id !== targetProject.id)
      );
      setDeleteProjectTarget(null);
      toast.success("Project deleted", targetProject.name);
      router.refresh();
    } catch {
      toast.error("Network error", "Could not delete project.");
    } finally {
      setDeleteProjectLoading(false);
    }
  }

  async function handleUpdateTask(
    task: Task,
    updates: { status?: TaskStatus; assigned_to?: string | null }
  ) {
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t))
    );

    try {
      const res = await fetch(
        `/api/platform/tenants/${tenant.id}/tasks/${task.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTasks(previousTasks);
        toast.error(
          "Could not update task",
          payload?.error?.message ?? "Failed to update task"
        );
        return;
      }

      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? (payload.data as Task) : t))
      );
      toast.success("Task updated", task.title);
      router.refresh();
    } catch {
      setTasks(previousTasks);
      toast.error("Network error", "Could not update task.");
    }
  }

  async function handleConfirmDeleteTask() {
    if (!deleteTaskTarget) return;
    const targetTask = deleteTaskTarget;
    setDeleteTaskLoading(true);

    try {
      const res = await fetch(
        `/api/platform/tenants/${tenant.id}/tasks/${targetTask.id}`,
        { method: "DELETE" }
      );
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          "Could not delete task",
          payload?.error?.message ?? "Failed to delete task"
        );
        return;
      }

      setTasks((prev) => prev.filter((t) => t.id !== targetTask.id));
      setDeleteTaskTarget(null);
      toast.success("Task deleted", targetTask.title);
      router.refresh();
    } catch {
      toast.error("Network error", "Could not delete task.");
    } finally {
      setDeleteTaskLoading(false);
    }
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
        <StatCard
          label="Tasks"
          value={tasks.length}
          icon={CheckSquare}
        />
        <StatCard
          label="Messages"
          value={metrics.messageCount}
          icon={MessageSquare}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Organization Metadata</CardTitle>
            <CardDescription>
              Update the organization name or workspace URL handle.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="platform-tenant-name">Organization name</Label>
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
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3 font-mono text-xs text-muted-foreground">
                    /
                  </span>
                  <Input
                    id="platform-tenant-slug"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase())}
                    className="pl-6 font-mono text-sm"
                    required
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Lowercase letters, numbers, and hyphens only.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="submit"
                  disabled={!isDirty || savingMetadata}
                  className="w-full sm:w-auto"
                >
                  {savingMetadata ? "Saving..." : "Save changes"}
                </Button>
                {isDirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={savingMetadata}
                    onClick={() => {
                      setName(tenant.name);
                      setSlug(tenant.slug);
                    }}
                    className="gap-1.5 text-muted-foreground"
                  >
                    <RotateCcw className="size-3.5" />
                    Reset
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="gap-0 overflow-hidden p-0">
          <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">
                Organization Roster ({members.length})
              </CardTitle>
              <CardDescription className="text-xs">
                {adminCount} {adminCount === 1 ? "admin" : "admins"} ·{" "}
                {members.length - adminCount}{" "}
                {members.length - adminCount === 1 ? "member" : "members"}
              </CardDescription>
            </div>
            {members.length > 4 && (
              <SearchInput
                value={memberQuery}
                onChange={(val) => {
                  setMemberQuery(val);
                  setRosterPage(1);
                }}
                placeholder="Filter members..."
                className="w-full sm:w-48"
              />
            )}
          </div>

          <CardContent className="p-0">
            {availableUsers.length > 0 && (
              <form
                onSubmit={handleAddMember}
                className="flex flex-col gap-2 border-b border-border/60 bg-muted/15 px-5 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <Select
                    value={addMemberUserId}
                    onValueChange={(val) => {
                      if (val) setAddMemberUserId(val);
                    }}
                  >
                    <SelectTrigger
                      aria-label="Select user to add"
                      className="h-8 w-full min-w-0 text-xs"
                    >
                      <SelectValue>
                        {(() => {
                          const chosen = availableUsers.find(
                            (u) => u.id === addMemberUserId
                          );
                          return chosen
                            ? `${chosen.fullName || chosen.email} (${chosen.email})`
                            : "Add existing user to organization...";
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {availableUsers.map((u) => (
                        <SelectItem
                          key={u.id}
                          value={u.id}
                          className="text-xs"
                        >
                          {u.fullName || u.email} ({u.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Select
                    value={addMemberRole}
                    onValueChange={(val) => {
                      if (val) setAddMemberRole(val as OrganizationRole);
                    }}
                  >
                    <SelectTrigger
                      aria-label="Role for new member"
                      className="h-8 flex-1 text-xs sm:w-24 sm:flex-none"
                    >
                      <SelectValue>{addMemberRole}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member" className="text-xs">
                        member
                      </SelectItem>
                      <SelectItem value="admin" className="text-xs">
                        admin
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    type="submit"
                    size="sm"
                    disabled={!addMemberUserId || addingMember}
                    className="gap-1.5 shrink-0"
                  >
                    <UserPlus className="size-3.5" />
                    {addingMember ? "Adding..." : "Add"}
                  </Button>
                </div>
              </form>
            )}
            {filteredMembers.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
                <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Users className="size-4" />
                </div>
                <p className="text-sm font-medium">
                  {members.length === 0
                    ? "No members yet"
                    : "No members match your filter"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {members.length === 0
                    ? "Users who join this organization will appear here."
                    : "Try a different name, email, or role."}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/70">
                  {paginatedMembers.map((m) => {
                    const displayName = m.fullName || m.email || m.userId;
                    const isOnlyAdmin = m.role === "admin" && adminCount <= 1;
                    return (
                      <div
                        key={m.id}
                        className="flex flex-col justify-between gap-2.5 px-5 py-3 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">
                            {getInitials(displayName)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {displayName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {m.email ? `${m.email} · ` : ""}
                              Joined {formatRelativeTime(m.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
                          <Select
                            value={m.role}
                            disabled={isOnlyAdmin}
                            onValueChange={(val) => {
                              if (val) {
                                void handleMemberRoleChange(
                                  m,
                                  val as OrganizationRole
                                );
                              }
                            }}
                          >
                            <SelectTrigger
                              aria-label={`Role for ${displayName}`}
                              title={
                                isOnlyAdmin
                                  ? "Organization must retain at least one admin"
                                  : "Change member role"
                              }
                              className="h-7 w-24 rounded-md px-2.5 text-xs font-medium"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin" className="text-xs">
                                admin
                              </SelectItem>
                              <SelectItem value="member" className="text-xs">
                                member
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={isOnlyAdmin}
                            title={
                              isOnlyAdmin
                                ? "Cannot remove the last admin"
                                : "Remove member"
                            }
                            aria-label={`Remove ${displayName}`}
                            onClick={() => setRemoveMemberTarget(m)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <UserMinus className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <PaginationControls
                  currentPage={safeRosterPage}
                  totalItems={filteredMembers.length}
                  pageSize={rosterPageSize}
                  onPageChange={setRosterPage}
                  itemLabel="members"
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Workspace Operations</CardTitle>
            <CardDescription className="text-xs">
              Monitor and intervene on organization projects and tasks for
              support or emergencies.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
            <Button
              type="button"
              size="xs"
              variant={opsTab === "projects" ? "default" : "outline"}
              onClick={() => setOpsTab("projects")}
              className="gap-1.5"
            >
              <FolderKanban className="size-3.5" />
              Projects
              <span className="tabular-nums opacity-80">{projects.length}</span>
            </Button>
            <Button
              type="button"
              size="xs"
              variant={opsTab === "tasks" ? "default" : "outline"}
              onClick={() => setOpsTab("tasks")}
              className="gap-1.5"
            >
              <CheckSquare className="size-3.5" />
              Tasks
              <span className="tabular-nums opacity-80">{tasks.length}</span>
            </Button>
          </div>
        </div>

        {opsTab === "projects" ? (
          <div>
            <div className="flex flex-col gap-2 border-b border-border/60 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchInput
                value={projectQuery}
                onChange={(val) => {
                  setProjectQuery(val);
                  setProjectPage(1);
                }}
                placeholder="Search projects..."
                className="w-full sm:w-64"
              />
              <span className="text-xs text-muted-foreground tabular-nums">
                {filteredProjects.length}{" "}
                {filteredProjects.length === 1 ? "project" : "projects"}
              </span>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
                <FolderKanban className="size-6 text-muted-foreground" />
                <p className="text-sm font-medium">
                  {projects.length === 0
                    ? "No projects in this organization"
                    : "No projects match your search"}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/70">
                  {paginatedProjects.map((project) => {
                    const count = taskCountsByProject.get(project.id) ?? 0;
                    const isProjectActive = project.status === "active";
                    return (
                      <div
                        key={project.id}
                        className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold">
                              {project.name}
                            </span>
                            <Badge
                              variant={
                                isProjectActive ? "success" : "secondary"
                              }
                            >
                              {project.status}
                            </Badge>
                            <Badge variant="outline" className="tabular-nums">
                              {count} {count === 1 ? "task" : "tasks"}
                            </Badge>
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {project.description || "No description"} · Updated{" "}
                            {formatRelativeTime(project.updated_at)}
                          </p>
                        </div>

                        <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => void handleToggleProjectStatus(project)}
                            className="gap-1"
                          >
                            {isProjectActive ? (
                              <>
                                <Archive className="size-3" />
                                Archive
                              </>
                            ) : (
                              <>
                                <ArchiveRestore className="size-3" />
                                Restore
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Delete project ${project.name}`}
                            onClick={() => setDeleteProjectTarget(project)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <PaginationControls
                  currentPage={safeProjectPage}
                  totalItems={filteredProjects.length}
                  pageSize={opsPageSize}
                  onPageChange={setProjectPage}
                  itemLabel="projects"
                />
              </>
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-col gap-2.5 border-b border-border/60 px-5 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <SearchInput
                  value={taskQuery}
                  onChange={(val) => {
                    setTaskQuery(val);
                    setTaskPage(1);
                  }}
                  placeholder="Search tasks..."
                  className="w-full sm:w-56"
                />
                <Select
                  value={taskProjectFilter}
                  onValueChange={(val) => {
                    if (val) {
                      setTaskProjectFilter(val);
                      setTaskPage(1);
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter tasks by project"
                    className="h-9 w-full sm:w-44 text-xs font-medium"
                  >
                    <SelectValue>
                      {taskProjectFilter === "all"
                        ? "All projects"
                        : (projectMap.get(taskProjectFilter)?.name ??
                          "All projects")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      All projects
                    </SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "todo", label: "To Do" },
                    { id: "in_progress", label: "In Progress" },
                    { id: "done", label: "Done" },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.id}
                    type="button"
                    size="xs"
                    variant={
                      taskStatusFilter === item.id ? "default" : "outline"
                    }
                    onClick={() => {
                      setTaskStatusFilter(item.id);
                      setTaskPage(1);
                    }}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
                <CheckSquare className="size-6 text-muted-foreground" />
                <p className="text-sm font-medium">
                  {tasks.length === 0
                    ? "No tasks in this organization"
                    : "No tasks match your filters"}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/70">
                  {paginatedTasks.map((task) => {
                    const proj = projectMap.get(task.project_id);
                    return (
                      <div
                        key={task.id}
                        className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25 lg:flex-row lg:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium">
                              {task.title}
                            </span>
                            <Badge variant={PRIORITY_VARIANTS[task.priority]}>
                              {task.priority}
                            </Badge>
                            {proj && (
                              <Badge variant="outline">{proj.name}</Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {task.description || "No description"} · Updated{" "}
                            {formatRelativeTime(task.updated_at)}
                          </p>
                        </div>

                        <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:w-auto lg:shrink-0">
                          <Select
                            value={task.status}
                            onValueChange={(val) => {
                              if (val) {
                                void handleUpdateTask(task, {
                                  status: val as TaskStatus,
                                });
                              }
                            }}
                          >
                            <SelectTrigger
                              aria-label={`Status for ${task.title}`}
                              className="h-7 min-w-[6.5rem] flex-1 rounded-md px-2 text-xs font-medium sm:w-28 sm:flex-none"
                            >
                              <SelectValue>
                                {TASK_STATUS_LABELS[task.status]}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="todo" className="text-xs">
                                To Do
                              </SelectItem>
                              <SelectItem
                                value="in_progress"
                                className="text-xs"
                              >
                                In Progress
                              </SelectItem>
                              <SelectItem value="done" className="text-xs">
                                Done
                              </SelectItem>
                            </SelectContent>
                          </Select>

                          <Select
                            value={task.assigned_to ?? "__unassigned__"}
                            onValueChange={(val) => {
                              if (val !== null) {
                                void handleUpdateTask(task, {
                                  assigned_to:
                                    val === "__unassigned__" ? null : val,
                                });
                              }
                            }}
                          >
                            <SelectTrigger
                              aria-label={`Assignee for ${task.title}`}
                              className="h-7 min-w-[7.5rem] flex-1 rounded-md px-2 text-xs font-medium sm:w-36 sm:flex-none"
                            >
                              <SelectValue>
                                {task.assigned_to
                                  ? (memberNameMap.get(task.assigned_to) ??
                                    "Unassigned")
                                  : "Unassigned"}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem
                                value="__unassigned__"
                                className="text-xs"
                              >
                                Unassigned
                              </SelectItem>
                              {members.map((m) => (
                                <SelectItem
                                  key={m.userId}
                                  value={m.userId}
                                  className="text-xs"
                                >
                                  {m.fullName || m.email}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Delete task ${task.title}`}
                            onClick={() => setDeleteTaskTarget(task)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <PaginationControls
                  currentPage={safeTaskPage}
                  totalItems={filteredTasks.length}
                  pageSize={opsPageSize}
                  onPageChange={setTaskPage}
                  itemLabel="tasks"
                />
              </>
            )}
          </div>
        )}
      </Card>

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
        onConfirm={handleDelete}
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
    </div >
  );
}
