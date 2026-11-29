"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FolderKanban, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type {
  OrganizationRole,
  Project,
  ProjectStatus,
  TenantStatus,
} from "@/types/database";

export function ProjectsClient({
  tenantId,
  tenantStatus,
  role,
  initialProjects,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  role: OrganizationRole;
  initialProjects: Project[];
}) {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = role === "admin" && tenantStatus === "active";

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
    setError(null);
    setCreating(true);

    try {
      const res = await fetch(`/api/tenants/${tenantId}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to create project");
        return;
      }

      setProjects((prev) => [payload.data as Project, ...prev]);
      setName("");
      setDescription("");
      setShowCreate(false);
      router.refresh();
    } catch {
      setError("Network error while creating project");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleStatus(project: Project) {
    setError(null);
    const nextStatus = project.status === "active" ? "archived" : "active";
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
        setError(payload?.error?.message ?? "Failed to update project status");
        return;
      }
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? (payload.data as Project) : p))
      );
      router.refresh();
    } catch {
      setError("Network error while updating project");
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const payload = await res.json();
        setError(payload?.error?.message ?? "Failed to delete project");
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setError("Network error while deleting project");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">
            Projects
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize initiatives and track deliverables inside this workspace.
          </p>
        </div>

        {canManage && (
          <Button
            size="sm"
            variant={showCreate ? "outline" : "default"}
            className="gap-1.5 self-start sm:self-auto"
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

      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      {canManage && showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create Project</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="project-name">Project name</Label>
                <Input
                  id="project-name"
                  placeholder="Q4 Platform Launch"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="project-desc">Description</Label>
                <Textarea
                  id="project-desc"
                  placeholder="Brief scope and objectives..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={creating}>
                  {creating ? "Creating..." : "Create Project"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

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
          <div className="flex items-center gap-1.5">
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
          </div>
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
          {filteredProjects.map((project) => (
            <Card
              key={project.id}
              className="justify-between transition-colors hover:border-foreground/25"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/workspace/${tenantId}/projects/${project.id}`}
                    className="text-sm font-semibold tracking-tight hover:underline"
                  >
                    {project.name}
                  </Link>
                  <Badge
                    variant={project.status === "active" ? "success" : "outline"}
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
              </div>

              <div className="flex items-center justify-between border-t border-border/60 pt-3">
                <Link
                  href={`/workspace/${tenantId}/projects/${project.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Open tasks <ArrowRight className="size-3" />
                </Link>
                {canManage && (
                  <div className="flex items-center gap-1">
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
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete project"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? All tasks inside this project will also be permanently deleted.`}
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
