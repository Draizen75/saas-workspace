"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FolderKanban, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type { OrganizationRole, Project, TenantStatus } from "@/types/database";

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
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = role === "admin" && tenantStatus === "active";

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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-sm text-muted-foreground">
          Organize work and track project tasks within this organization.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="size-4" />
              New Project
            </CardTitle>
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
              <div>
                <Button type="submit" disabled={creating}>
                  {creating ? "Creating..." : "Create Project"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {projects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <FolderKanban className="mx-auto size-8 text-muted-foreground" />
            <p className="text-sm font-medium">No projects yet</p>
            <p className="text-xs text-muted-foreground">
              {canManage
                ? "Create your first project above to start adding tasks."
                : "Ask an organization administrator to create a project."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <Card key={project.id} className="justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/workspace/${tenantId}/projects/${project.id}`}
                    className="font-semibold hover:underline"
                  >
                    {project.name}
                  </Link>
                  <Badge
                    variant={project.status === "active" ? "success" : "secondary"}
                  >
                    {project.status}
                  </Badge>
                </div>
                {project.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {project.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t pt-3">
                <Link
                  href={`/workspace/${tenantId}/projects/${project.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                >
                  View tasks <ArrowRight className="size-3" />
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
