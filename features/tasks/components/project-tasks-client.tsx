"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  ListTodo,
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
import { StatCard } from "@/components/shared/stat-card";
import { useToast } from "@/components/shared/toast-provider";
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
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const [editTarget, setEditTarget] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editAssignee, setEditAssignee] = useState<string>("");
  const [editStatus, setEditStatus] = useState<TaskStatus>("todo");
  const [editDueDate, setEditDueDate] = useState<string>("");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "mine" | "open" | "done">("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all"
  );

  const isAdmin = role === "admin" && tenantStatus === "active";
  const memberLookup = new Map(members.map((m) => [m.userId, m.label]));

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
        .channel(`project-tasks:${project.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "tasks",
            filter: `project_id=eq.${project.id}`,
          },
          (payload) => {
            const incoming = payload.new as Task;
            setTasks((prev) => {
              if (prev.some((t) => t.id === incoming.id)) return prev;
              const optIdx = prev.findIndex(
                (t) =>
                  t.id.startsWith("optimistic-") && t.title === incoming.title
              );
              if (optIdx !== -1) {
                const copy = [...prev];
                copy[optIdx] = incoming;
                return copy;
              }
              return [incoming, ...prev];
            });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "tasks",
            filter: `project_id=eq.${project.id}`,
          },
          (payload) => {
            const updated = payload.new as Task;
            setTasks((prev) =>
              prev.map((t) => (t.id === updated.id ? updated : t))
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "tasks",
            filter: `project_id=eq.${project.id}`,
          },
          (payload) => {
            const deletedId = (payload.old as { id?: string })?.id;
            if (deletedId) {
              setTasks((prev) => prev.filter((t) => t.id !== deletedId));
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
  }, [project.id]);

  const todoCount = tasks.filter((t) => t.status === "todo").length;
  const inProgressCount = tasks.filter(
    (t) => t.status === "in_progress"
  ).length;
  const doneCount = tasks.filter((t) => t.status === "done").length;

  const filteredTasks = tasks.filter((t) => {
    if (filter === "mine" && t.assigned_to !== currentUserId) return false;
    if (filter === "open" && t.status === "done") return false;
    if (filter === "done" && t.status !== "done") return false;
    if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q)
    );
  });

  const filterCounts = {
    all: tasks.length,
    mine: tasks.filter((t) => t.assigned_to === currentUserId).length,
    open: tasks.filter((t) => t.status !== "done").length,
    done: doneCount,
  };

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const draftTitle = title;
    const draftDesc = description;
    const draftPriority = priority;
    const draftAssignee = assignedTo || null;
    const draftDueDate = dueDate || null;
    const tempId = `optimistic-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    setError(null);
    setTitle("");
    setDescription("");
    setAssignedTo("");
    setDueDate("");
    setShowCreate(false);
    setTasks((prev) => [
      {
        id: tempId,
        tenant_id: tenantId,
        project_id: project.id,
        title: draftTitle.trim() || draftTitle,
        description: draftDesc,
        status: "todo",
        priority: draftPriority,
        assigned_to: draftAssignee,
        created_by: currentUserId,
        due_date: draftDueDate,
        created_at: now,
        updated_at: now,
      },
      ...prev,
    ]);

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: draftTitle,
            description: draftDesc,
            priority: draftPriority,
            assigned_to: draftAssignee,
            due_date: draftDueDate,
          }),
        }
      );

      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to create task";
        setTasks((prev) => prev.filter((t) => t.id !== tempId));
        setTitle(draftTitle);
        setDescription(draftDesc);
        setAssignedTo(draftAssignee ?? "");
        setDueDate(draftDueDate ?? "");
        setShowCreate(true);
        setError(msg);
        toast.error("Could not create task", msg);
        return;
      }

      setTasks((prev) =>
        prev.map((t) => (t.id === tempId ? (payload.data as Task) : t))
      );
      toast.success("Task created", draftTitle.trim());
      router.refresh();
    } catch {
      setTasks((prev) => prev.filter((t) => t.id !== tempId));
      setTitle(draftTitle);
      setDescription(draftDesc);
      setAssignedTo(draftAssignee ?? "");
      setDueDate(draftDueDate ?? "");
      setShowCreate(true);
      setError("Network error while creating task");
      toast.error("Network error", "Could not create task.");
    }
  }

  async function handleStatusChange(task: Task, status: TaskStatus) {
    setError(null);
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status } : t))
    );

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
        const msg = payload?.error?.message ?? "Failed to update task";
        setTasks(previousTasks);
        setError(msg);
        toast.error("Could not update status", msg);
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? (payload.data as Task) : t))
      );
      toast.success("Task status updated", task.title);
      router.refresh();
    } catch {
      setTasks(previousTasks);
      setError("Network error while updating task");
      toast.error("Network error", "Could not update task status.");
    }
  }

  function openEditModal(task: Task) {
    setError(null);
    setEditTarget(task);
    setEditTitle(task.title);
    setEditDescription(task.description);
    setEditPriority(task.priority);
    setEditAssignee(task.assigned_to ?? "");
    setEditStatus(task.status);
    setEditDueDate(task.due_date ?? "");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const targetId = editTarget.id;
    const nextTitle = editTitle;
    const nextDesc = editDescription;
    const nextPriority = editPriority;
    const nextAssignee = editAssignee || null;
    const nextStatus = editStatus;
    const nextDueDate = editDueDate || null;
    const previousTasks = tasks;

    setError(null);
    setEditTarget(null);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === targetId
          ? {
              ...t,
              title: nextTitle.trim() || t.title,
              description: nextDesc,
              priority: nextPriority,
              assigned_to: nextAssignee,
              status: nextStatus,
              due_date: nextDueDate,
            }
          : t
      )
    );

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks/${targetId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: nextTitle,
            description: nextDesc,
            priority: nextPriority,
            assigned_to: nextAssignee,
            status: nextStatus,
            due_date: nextDueDate,
          }),
        }
      );
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update task";
        setTasks(previousTasks);
        setError(msg);
        toast.error("Could not update task", msg);
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === targetId ? (payload.data as Task) : t))
      );
      toast.success("Task updated", nextTitle.trim());
      router.refresh();
    } catch {
      setTasks(previousTasks);
      setError("Network error while updating task");
      toast.error("Network error", "Could not update task.");
    }
  }

  async function handleDeleteTask() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const previousTasks = tasks;

    setError(null);
    setDeleteTarget(null);
    setTasks((prev) => prev.filter((t) => t.id !== targetId));

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks/${targetId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const payload = await res.json();
        const msg = payload?.error?.message ?? "Failed to delete task";
        setTasks(previousTasks);
        setError(msg);
        toast.error("Could not delete task", msg);
        return;
      }
      toast.success("Task deleted");
      router.refresh();
    } catch {
      setTasks(previousTasks);
      setError("Network error while deleting task");
      toast.error("Network error", "Could not delete task.");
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Tasks" value={tasks.length} icon={CheckSquare} />
        <StatCard label="To Do" value={todoCount} icon={ListTodo} />
        <StatCard
          label="In Progress"
          value={inProgressCount}
          icon={Clock}
          iconClassName="text-amber-500"
        />
        <StatCard
          label="Completed"
          value={doneCount}
          icon={CheckCircle2}
          iconClassName="text-emerald-600"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {error}
        </div>
      )}

      {tasks.length > 0 && (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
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

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-48">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search tasks..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Select
              value={priorityFilter}
              onValueChange={(val) => {
                if (val) setPriorityFilter(val as "all" | TaskPriority);
              }}
            >
              <SelectTrigger
                aria-label="Filter by priority"
                className="h-8 w-32 text-xs"
              >
                <SelectValue>
                  {priorityFilter === "all"
                    ? "All priorities"
                    : priorityFilter === "high"
                      ? "High"
                      : priorityFilter === "medium"
                        ? "Medium"
                        : "Low"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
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
                : "Try selecting another filter or clearing your search."}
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
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      title={`Priority: ${task.priority}`}
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${priorityDot}`}
                    />
                    <div className="min-w-0 space-y-1">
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
                        {task.due_date && (
                          <Badge variant="outline" className="gap-1">
                            <Calendar className="size-3" />
                            {new Date(task.due_date).toLocaleDateString()}
                          </Badge>
                        )}
                      </div>
                      {task.description && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {task.description}
                        </p>
                      )}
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
        onConfirm={handleDeleteTask}
        onCancel={() => setDeleteTarget(null)}
      />

      {isAdmin && showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-task-title"
        >
          <Card className="w-full max-w-lg shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle id="create-task-title">New Task</CardTitle>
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
              <form onSubmit={handleCreateTask} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="task-title">Title</Label>
                  <Input
                    id="task-title"
                    placeholder="Implement RLS integration tests"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="task-desc">Description</Label>
                  <Textarea
                    id="task-desc"
                    placeholder="Acceptance criteria or notes..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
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
                        setAssignedTo(
                          val === "__unassigned__" || !val ? "" : val
                        );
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
                        <SelectItem value="__unassigned__">
                          Unassigned
                        </SelectItem>
                        {members.map((m) => (
                          <SelectItem key={m.userId} value={m.userId}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="task-due">Due date</Label>
                    <Input
                      id="task-due"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreate(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Create Task</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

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
                <div className="space-y-1.5">
                  <Label htmlFor="edit-task-desc">Description</Label>
                  <Textarea
                    id="edit-task-desc"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={2}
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
                <div className="grid gap-3 sm:grid-cols-2">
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
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-task-due">Due date</Label>
                    <Input
                      id="edit-task-due"
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                    />
                  </div>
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
    </div>
  );
}
