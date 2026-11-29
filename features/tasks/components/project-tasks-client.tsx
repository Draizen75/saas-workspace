"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckSquare, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import type {
  OrganizationRole,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  TenantStatus,
} from "@/types/database";

export interface MemberOption {
  userId: string;
  label: string;
}

export function ProjectTasksClient({
  tenantId,
  tenantStatus,
  project,
  role,
  currentUserId,
  initialTasks,
  members,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  project: Project;
  role: OrganizationRole;
  currentUserId: string;
  initialTasks: Task[];
  members: MemberOption[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [filter, setFilter] = useState<"all" | "mine" | "open" | "done">("all");

  const isAdmin = role === "admin" && tenantStatus === "active";
  const memberLookup = new Map(members.map((m) => [m.userId, m.label]));

  const filteredTasks = tasks.filter((t) => {
    if (filter === "mine") return t.assigned_to === currentUserId;
    if (filter === "open") return t.status !== "done";
    if (filter === "done") return t.status === "done";
    return true;
  });

  const filterCounts = {
    all: tasks.length,
    mine: tasks.filter((t) => t.assigned_to === currentUserId).length,
    open: tasks.filter((t) => t.status !== "done").length,
    done: tasks.filter((t) => t.status === "done").length,
  };

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            priority,
            assigned_to: assignedTo || null,
          }),
        }
      );

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to create task");
        return;
      }

      setTasks((prev) => [payload.data as Task, ...prev]);
      setTitle("");
      setAssignedTo("");
      router.refresh();
    } catch {
      setError("Network error while creating task");
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(task: Task, status: TaskStatus) {
    setError(null);
    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks/${task.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to update task");
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? (payload.data as Task) : t))
      );
      router.refresh();
    } catch {
      setError("Network error while updating task");
    }
  }

  async function handleDeleteTask() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const payload = await res.json();
        setError(payload?.error?.message ?? "Failed to delete task");
        return;
      }
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setDeleteTarget(null);
      router.refresh();
    } catch {
      setError("Network error while deleting task");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={`/workspace/${tenantId}/projects`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to projects
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {project.name}
            </h1>
            {project.description && (
              <p className="text-sm text-muted-foreground">
                {project.description}
              </p>
            )}
          </div>
          <Badge variant={project.status === "active" ? "success" : "secondary"}>
            {project.status}
          </Badge>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="size-4" />
              Add Task
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateTask}
              className="grid gap-3 sm:grid-cols-4 sm:items-end"
            >
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="task-title">Title</Label>
                <Input
                  id="task-title"
                  placeholder="Implement RLS integration tests"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Priority</Label>
                <Select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-assignee">Assignee</Label>
                <Select
                  id="task-assignee"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Button type="submit" disabled={creating}>
                  {creating ? "Adding..." : "Add Task"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: "All" },
              { key: "mine", label: "Assigned to me" },
              { key: "open", label: "Open" },
              { key: "done", label: "Done" },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              size="xs"
              variant={filter === tab.key ? "default" : "outline"}
              onClick={() => setFilter(tab.key)}
            >
              {tab.label} ({filterCounts[tab.key]})
            </Button>
          ))}
        </div>
      )}

      {filteredTasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <CheckSquare className="mx-auto size-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              {tasks.length === 0
                ? "No tasks in this project"
                : "No tasks match this filter"}
            </p>
            <p className="text-xs text-muted-foreground">
              {tasks.length === 0
                ? isAdmin
                  ? "Add a task above to start tracking work."
                  : "No tasks have been created yet."
                : "Try selecting another filter above."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredTasks.map((task) => {
            const canUpdateStatus =
              tenantStatus === "active" &&
              (role === "admin" || task.assigned_to === currentUserId);

            return (
              <div
                key={task.id}
                className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{task.title}</span>
                    <Badge
                      variant={
                        task.priority === "high"
                          ? "destructive"
                          : task.priority === "medium"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {task.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Assignee:{" "}
                    {task.assigned_to
                      ? memberLookup.get(task.assigned_to) ?? "Member"
                      : "Unassigned"}
                    {role !== "admin" &&
                      task.assigned_to !== currentUserId &&
                      " · Read-only"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Select
                    aria-label={`Status for ${task.title}`}
                    value={task.status}
                    disabled={!canUpdateStatus}
                    onChange={(e) =>
                      handleStatusChange(task, e.target.value as TaskStatus)
                    }
                    className="w-36"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </Select>

                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteTarget(task)}
                      aria-label={`Delete ${task.title}`}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete task"
        description={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete task"
        loading={deleting}
        onConfirm={handleDeleteTask}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
