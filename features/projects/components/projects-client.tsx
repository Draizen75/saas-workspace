"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowRight,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast-provider";
import type {
  OrganizationRole,
  Project,
  ProjectStatus,
  TenantStatus,
} from "@/types/database";

export interface ProjectWithCounts extends Project {
  totalTasks: number;
  doneTasks: number;
}

export function ProjectsClient({
  tenantId,
  tenantStatus,
  role,
  initialProjects,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  role: OrganizationRole;
  initialProjects: ProjectWithCounts[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [projects, setProjects] =
    useState<ProjectWithCounts[]>(initialProjects);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [editTarget, setEditTarget] = useState<ProjectWithCounts | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<ProjectWithCounts | null>(
    null
  );

  const canManage = role === "admin" && tenantStatus === "active";

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function connect() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (!active) return;

      channel = supabase
        .channel(`tenant-projects:${tenantId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "projects",
            filter: `tenant_id=eq.${tenantId}`,
          },
          (payload) => {
            const incoming = payload.new as Project;
            setProjects((prev) => {
              if (prev.some((p) => p.id === incoming.id)) return prev;
              const optIdx = prev.findIndex(
                (p) => p.id.startsWith("optimistic-") && p.name === incoming.name
              );
              const nextItem: ProjectWithCounts = {
                ...incoming,
                totalTasks: 0,
                doneTasks: 0,
              };
              if (optIdx !== -1) {
                const copy = [...prev];
                copy[optIdx] = nextItem;
                return copy;
              }
              return [nextItem, ...prev];
            });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "projects",
            filter: `tenant_id=eq.${tenantId}`,
          },
          (payload) => {
            const updated = payload.new as Project;
            setProjects((prev) =>
              prev.map((p) =>
                p.id === updated.id
                  ? {
                      ...updated,
                      totalTasks: p.totalTasks,
                      doneTasks: p.doneTasks,
                    }
                  : p
              )
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "projects",
            filter: `tenant_id=eq.${tenantId}`,
          },
          (payload) => {
            const deletedId = (payload.old as { id?: string })?.id;
            if (deletedId) {
              setProjects((prev) => prev.filter((p) => p.id !== deletedId));
            }
          }
        )
        .subscribe();
    }

    void connect();

    return () => {
      active = false;
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [tenantId]);

  const filteredProjects = projects.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const draftName = name;
    const draftDescription = description;
    const tempId = `optimistic-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    setName("");
    setDescription("");
    setShowCreate(false);
    toast.success("Project created", draftName.trim() || draftName);
    setProjects((prev) => [
      {
        id: tempId,
        tenant_id: tenantId,
        name: draftName.trim() || draftName,
        description: draftDescription,
        status: "active",
        created_by: null,
        created_at: now,
        updated_at: now,
        totalTasks: 0,
        doneTasks: 0,
      },
      ...prev,
    ]);

    try {
      const res = await fetch(`/api/tenants/${tenantId}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: draftName, description: draftDescription }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to create project";
        setProjects((prev) => prev.filter((p) => p.id !== tempId));
        setName(draftName);
        setDescription(draftDescription);
        setShowCreate(true);
        toast.error("Could not create project", msg);
        return;
      }

      const created = payload.data as Project;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === tempId ? { ...created, totalTasks: 0, doneTasks: 0 } : p
        )
      );
      router.refresh();
    } catch {
      setProjects((prev) => prev.filter((p) => p.id !== tempId));
      setName(draftName);
      setDescription(draftDescription);
      setShowCreate(true);
      toast.error("Network error", "Could not create project.");
    }
  }

  function openEditModal(project: ProjectWithCounts) {
    setEditTarget(project);
    setEditName(project.name);
    setEditDesc(project.description);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const targetId = editTarget.id;
    const nextName = editName;
    const nextDesc = editDesc;
    const previousProjects = projects;

    setEditTarget(null);
    toast.success("Project updated", nextName.trim() || editTarget.name);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === targetId
          ? { ...p, name: nextName.trim() || p.name, description: nextDesc }
          : p
      )
    );

    try {
      const res = await fetch(`/api/tenants/${tenantId}/projects/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nextName, description: nextDesc }),
      });
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update project";
        setProjects(previousProjects);
        toast.error("Could not update project", msg);
        return;
      }
      const updated = payload.data as Project;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === targetId
            ? { ...updated, totalTasks: p.totalTasks, doneTasks: p.doneTasks }
            : p
        )
      );
      router.refresh();
    } catch {
      setProjects(previousProjects);
      toast.error("Network error", "Could not update project.");
    }
  }

  async function handleToggleStatus(project: ProjectWithCounts) {
    const nextStatus = project.status === "active" ? "archived" : "active";
    const previousProjects = projects;

    toast.success(
      nextStatus === "archived" ? "Project archived" : "Project restored",
      project.name
    );
    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, status: nextStatus } : p))
    );

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update project status";
        setProjects(previousProjects);
        toast.error("Could not update status", msg);
        return;
      }
      const updated = payload.data as Project;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === project.id
            ? { ...updated, totalTasks: p.totalTasks, doneTasks: p.doneTasks }
            : p
        )
      );
      router.refresh();
    } catch {
      setProjects(previousProjects);
      toast.error("Network error", "Could not update project status.");
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const previousProjects = projects;

    setDeleteTarget(null);
    toast.success("Project deleted");
    setProjects((prev) => prev.filter((p) => p.id !== targetId));

    try {
      const res = await fetch(`/api/tenants/${tenantId}/projects/${targetId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const payload = await res.json();
        const msg = payload?.error?.message ?? "Failed to delete project";
        setProjects(previousProjects);
        toast.error("Could not delete project", msg);
        return;
      }
      router.refresh();
    } catch {
      setProjects(previousProjects);
      toast.error("Network error", "Could not delete project.");
    }
  }

  return (
    <div className="space-y-6">
      {projects.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Filter projects..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "active", "archived"] as const).map((status) => (
              <Button
                key={status}
                type="button"
                size="xs"
                variant={statusFilter === status ? "default" : "outline"}
                onClick={() => setStatusFilter(status)}
              >
                {status === "all"
                  ? "All"
                  : status === "active"
                    ? "Active"
                    : "Archived"}
              </Button>
            ))}
            {canManage && (
              <Button
                size="sm"
                variant={showCreate ? "outline" : "default"}
                className="ml-1 gap-1.5"
                onClick={() => setShowCreate((v) => !v)}
              >
                {showCreate ? (
                  <>
                    <X className="size-3.5" />
                    Cancel
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" />
                    New Project
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      )}

      {projects.length === 0 && canManage && (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant={showCreate ? "outline" : "default"}
            className="gap-1.5"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? (
              <>
                <X className="size-3.5" />
                Cancel
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                New Project
              </>
            )}
          </Button>
        </div>
      )}

      {filteredProjects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <div className="mx-auto flex size-10 items-center justify-center rounded-xl border bg-muted/40">
              <FolderKanban className="size-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">
              {projects.length === 0
                ? "No projects yet"
                : "No projects match your filter"}
            </p>
            <p className="text-xs text-muted-foreground">
              {projects.length === 0
                ? canManage
                  ? "Click New Project to create your first initiative."
                  : "Ask an organization administrator to create a project."
                : "Try clearing the search or status filter."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredProjects.map((project) => {
            const isPendingSync = project.id.startsWith("optimistic-");
            const pct =
              project.totalTasks > 0
                ? Math.round((project.doneTasks / project.totalTasks) * 100)
                : 0;
            return (
              <Card
                key={project.id}
                className={`justify-between transition-colors hover:border-foreground/25 ${
                  isPendingSync ? "opacity-75" : ""
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    {isPendingSync ? (
                      <span className="text-sm font-semibold tracking-tight">
                        {project.name}
                      </span>
                    ) : (
                      <Link
                        href={`/workspace/${tenantId}/projects/${project.id}`}
                        className="text-sm font-semibold tracking-tight hover:underline"
                      >
                        {project.name}
                      </Link>
                    )}
                    <Badge
                      variant={
                        project.status === "active" ? "success" : "outline"
                      }
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          project.status === "active"
                            ? "bg-emerald-500"
                            : "bg-muted-foreground"
                        }`}
                      />
                      {project.status}
                    </Badge>
                  </div>

                  {project.description ? (
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {project.description}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground/60">
                      No description provided
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {project.doneTasks} / {project.totalTasks} tasks done
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/60 pt-3">
                  {isPendingSync ? (
                    <span className="text-xs text-muted-foreground">
                      Syncing...
                    </span>
                  ) : (
                    <Link
                      href={`/workspace/${tenantId}/projects/${project.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Open tasks <ArrowRight className="size-3" />
                    </Link>
                  )}
                  {canManage && !isPendingSync && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => openEditModal(project)}
                        aria-label={`Edit ${project.name}`}
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => handleToggleStatus(project)}
                      >
                        {project.status === "active" ? "Archive" : "Reopen"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setDeleteTarget(project)}
                        aria-label={`Delete ${project.name}`}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-project-title"
        >
          <Card className="w-full max-w-md p-6 shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle id="edit-project-title">Edit Project</CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setEditTarget(null)}
                aria-label="Close edit modal"
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-proj-name">Project name</Label>
                  <Input
                    id="edit-proj-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-proj-desc">Description</Label>
                  <Textarea
                    id="edit-proj-desc"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? All tasks inside this project will also be permanently deleted.`}
        confirmLabel="Delete project"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {canManage && showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
        >
          <Card className="max-h-[90dvh] w-full max-w-md overflow-y-auto shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle id="create-project-title">Create Project</CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Close modal"
                onClick={() => setShowCreate(false)}
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="project-name">Project name</Label>
                  <Input
                    id="project-name"
                    placeholder="Q4 Platform Launch"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="project-desc">Description</Label>
                  <Textarea
                    id="project-desc"
                    placeholder="Brief scope and objectives..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreate(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Create Project</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
