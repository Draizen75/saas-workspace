"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editAssignee, setEditAssignee] = useState<string>("");
  const [editStatus, setEditStatus] = useState<TaskStatus>("todo");
  const [savingEdit, setSavingEdit] = useState(false);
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
      setShowCreate(false);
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

  function openEditModal(task: Task) {
    setError(null);
    setEditTarget(task);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    setEditAssignee(task.assigned_to ?? "");
    setEditStatus(task.status);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks/${editTarget.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle,
            priority: editPriority,
            assigned_to: editAssignee || null,
            status: editStatus,
          }),
        }
      );
      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message ?? "Failed to update task");
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === editTarget.id ? (payload.data as Task) : t))
      );
      setEditTarget(null);
      router.refresh();
    } catch {
      setError("Network error while updating task");
    } finally {
      setSavingEdit(false);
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
      <div className="space-y-3">
        <Link
          href={`/workspace/${tenantId}/projects`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Projects
        </Link>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-[-0.02em]">
                {project.name}
              </h1>
              <Badge
                variant={project.status === "active" ? "success" : "outline"}
              >
                {project.status}
              </Badge>
            </div>
            {project.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {project.description}
              </p>
            )}
          </div>

          {isAdmin && (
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
                  Add Task
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      {isAdmin && showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>New Task</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateTask}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end"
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
                  value={priority}
                  onValueChange={(val) => {
                    if (val) setPriority(val as TaskPriority);
                  }}
                >
                  <SelectTrigger id="task-priority">
                    <SelectValue>
                      {priority === "low"
                        ? "Low"
                        : priority === "medium"
                          ? "Medium"
                          : "High"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-assignee">Assignee</Label>
                <Select
                  value={assignedTo || "__unassigned__"}
                  onValueChange={(val) => {
                    setAssignedTo(val === "__unassigned__" || !val ? "" : val);
                  }}
                >
                  <SelectTrigger id="task-assignee">
                    <SelectValue>
                      {assignedTo
                        ? memberLookup.get(assignedTo) ?? "Member"
                        : "Unassigned"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unassigned__">Unassigned</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Button type="submit" size="sm" disabled={creating}>
                  {creating ? "Adding..." : "Create Task"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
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
              {tab.label}
              <span className="ml-1 tabular-nums opacity-75">
                {filterCounts[tab.key]}
              </span>
            </Button>
          ))}
        </div>
      )}

      {filteredTasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <div className="mx-auto flex size-10 items-center justify-center rounded-xl border bg-muted/40">
              <CheckSquare className="size-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">
              {tasks.length === 0
                ? "No tasks in this project"
                : "No tasks match this filter"}
            </p>
            <p className="text-xs text-muted-foreground">
              {tasks.length === 0
                ? isAdmin
                  ? "Click Add Task to create the first task."
                  : "No tasks have been created yet."
                : "Try selecting another filter above."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="divide-y divide-border/70">
            {filteredTasks.map((task) => {
              const canUpdateStatus =
                tenantStatus === "active" &&
                (role === "admin" || task.assigned_to === currentUserId);

              const priorityDot =
                task.priority === "high"
                  ? "bg-rose-500"
                  : task.priority === "medium"
                    ? "bg-amber-500"
                    : "bg-zinc-400";

              return (
                <div
                  key={task.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      title={`Priority: ${task.priority}`}
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${priorityDot}`}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">
                          {task.title}
                        </span>
                        <Badge
                          variant={
                            task.priority === "high"
                              ? "destructive"
                              : task.priority === "medium"
                                ? "warning"
                                : "outline"
                          }
                        >
                          {task.priority}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {task.assigned_to
                          ? memberLookup.get(task.assigned_to) ?? "Member"
                          : "Unassigned"}
                        {role !== "admin" &&
                          task.assigned_to !== currentUserId &&
                          " · Read-only"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
                    <Select
                      value={task.status}
                      disabled={!canUpdateStatus}
                      onValueChange={(val) => {
                        if (val) void handleStatusChange(task, val as TaskStatus);
                      }}
                    >
                      <SelectTrigger
                        aria-label={`Status for ${task.title}`}
                        className="h-8 w-36 text-xs"
                      >
                        <SelectValue>
                          {task.status === "todo"
                            ? "To Do"
                            : task.status === "in_progress"
                              ? "In Progress"
                              : "Done"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">To Do</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="done">Done</SelectItem>
                      </SelectContent>
                    </Select>

                    {isAdmin && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditModal(task)}
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil className="size-3.5 text-muted-foreground" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTarget(task)}
                          aria-label={`Delete ${task.title}`}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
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

      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-task-title"
        >
          <Card className="w-full max-w-md p-6 shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle id="edit-task-title">Edit Task</CardTitle>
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
                  <Label htmlFor="edit-task-name">Title</Label>
                  <Input
                    id="edit-task-name"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-task-priority">Priority</Label>
                    <Select
                      value={editPriority}
                      onValueChange={(val) => {
                        if (val) setEditPriority(val as TaskPriority);
                      }}
                    >
                      <SelectTrigger id="edit-task-priority">
                        <SelectValue>
                          {editPriority === "low"
                            ? "Low"
                            : editPriority === "medium"
                              ? "Medium"
                              : "High"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-task-status">Status</Label>
                    <Select
                      value={editStatus}
                      onValueChange={(val) => {
                        if (val) setEditStatus(val as TaskStatus);
                      }}
                    >
                      <SelectTrigger id="edit-task-status">
                        <SelectValue>
                          {editStatus === "todo"
                            ? "To Do"
                            : editStatus === "in_progress"
                              ? "In Progress"
                              : "Done"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">To Do</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="done">Done</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-task-assignee">Assignee</Label>
                  <Select
                    value={editAssignee || "__unassigned__"}
                    onValueChange={(val) => {
                      setEditAssignee(
                        val === "__unassigned__" || !val ? "" : val
                      );
                    }}
                  >
                    <SelectTrigger id="edit-task-assignee">
                      <SelectValue>
                        {editAssignee
                          ? memberLookup.get(editAssignee) ?? "Member"
                          : "Unassigned"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__unassigned__">Unassigned</SelectItem>
                      {members.map((m) => (
                        <SelectItem key={m.userId} value={m.userId}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditTarget(null)}
                    disabled={savingEdit}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingEdit}>
                    {savingEdit ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
