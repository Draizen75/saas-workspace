"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  ListTodo,
  MoreVertical,
  Pencil,
  Plus,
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
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ModalDialog } from "@/components/shared/modal-dialog";
import { StatCard } from "@/components/shared/stat-card";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useToast } from "@/components/shared/toast-provider";
import type { TenantQuotaStatus } from "@/lib/billing/quotas";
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
  quotaStatus,
}: {
  tenantId: string;
  tenantStatus: TenantStatus;
  project: Project;
  role: OrganizationRole;
  currentUserId: string;
  initialTasks: Task[];
  members: MemberOption[];
  quotaStatus?: TenantQuotaStatus;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<Task | null>(null);
  const [completionNote, setCompletionNote] = useState("");
  const [proofUrl, setProofUrl] = useState("");

  const detailTask = useMemo(
    () => tasks.find((t) => t.id === detailTaskId) ?? null,
    [tasks, detailTaskId]
  );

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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutside(e: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenuId(null);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [openMenuId]);

  const isAdmin = role === "admin" && tenantStatus === "active";
  const memberLookup = useMemo(
    () => new Map(members.map((m) => [m.userId, m.label])),
    [members]
  );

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

  const { todoCount, inProgressCount, doneCount, filterCounts } = useMemo(() => {
    let todo = 0;
    let inProgress = 0;
    let done = 0;
    let mine = 0;

    for (const t of tasks) {
      if (t.status === "todo") todo += 1;
      else if (t.status === "in_progress") inProgress += 1;
      else if (t.status === "done") done += 1;
      if (t.assigned_to === currentUserId) mine += 1;
    }

    return {
      todoCount: todo,
      inProgressCount: inProgress,
      doneCount: done,
      filterCounts: {
        all: tasks.length,
        mine,
        open: tasks.length - done,
        done,
      },
    };
  }, [tasks, currentUserId]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filter === "mine" && t.assigned_to !== currentUserId) return false;
      if (filter === "open" && t.status === "done") return false;
      if (filter === "done" && t.status !== "done") return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [tasks, filter, priorityFilter, query, currentUserId]);

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const draftTitle = title;
    const draftDesc = description;
    const draftPriority = priority;
    const draftAssignee = assignedTo || null;
    const draftDueDate = dueDate || null;
    const tempId = `optimistic-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    setTitle("");
    setDescription("");
    setAssignedTo("");
    setDueDate("");
    setShowCreate(false);
    toast.success("Task created", draftTitle.trim() || draftTitle);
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
        toast.error("Could not create task", msg);
        return;
      }

      setTasks((prev) =>
        prev.map((t) => (t.id === tempId ? (payload.data as Task) : t))
      );
      router.refresh();
    } catch {
      setTasks((prev) => prev.filter((t) => t.id !== tempId));
      setTitle(draftTitle);
      setDescription(draftDesc);
      setAssignedTo(draftAssignee ?? "");
      setDueDate(draftDueDate ?? "");
      setShowCreate(true);
      toast.error("Network error", "Could not create task.");
    }
  }

  function requestStatusChange(task: Task, status: TaskStatus) {
    if (status === "done" && task.status !== "done") {
      setCompleteTarget(task);
      setCompletionNote(task.completion_note ?? "");
      setProofUrl(task.proof_url ?? "");
      return;
    }
    void handleStatusChange(task, status);
  }

  async function handleStatusChange(
    task: Task,
    status: TaskStatus,
    proof?: { completionNote: string; proofUrl: string }
  ) {
    const previousTasks = tasks;
    const trimmedNote = proof ? proof.completionNote.trim() || null : undefined;
    const trimmedUrl = proof ? proof.proofUrl.trim() || null : undefined;

    toast.success("Task status updated", task.title);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status,
              ...(status === "done"
                ? {
                    completed_at: new Date().toISOString(),
                    completed_by: currentUserId,
                    ...(trimmedNote !== undefined
                      ? { completion_note: trimmedNote }
                      : {}),
                    ...(trimmedUrl !== undefined
                      ? { proof_url: trimmedUrl }
                      : {}),
                  }
                : {
                    completed_at: null,
                    completed_by: null,
                    completion_note: null,
                    proof_url: null,
                  }),
            }
          : t
      )
    );

    try {
      const res = await fetch(
        `/api/tenants/${tenantId}/projects/${project.id}/tasks/${task.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            ...(trimmedNote !== undefined
              ? { completion_note: trimmedNote }
              : {}),
            ...(trimmedUrl !== undefined ? { proof_url: trimmedUrl } : {}),
          }),
        }
      );
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message ?? "Failed to update task";
        setTasks(previousTasks);
        toast.error("Could not update status", msg);
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? (payload.data as Task) : t))
      );
      router.refresh();
    } catch {
      setTasks(previousTasks);
      toast.error("Network error", "Could not update task status.");
    }
  }

  async function handleConfirmComplete(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    const target = completeTarget;
    const note = completionNote;
    const url = proofUrl;
    setCompleteTarget(null);
    await handleStatusChange(target, "done", {
      completionNote: note,
      proofUrl: url,
    });
  }

  function openEditModal(task: Task) {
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

    setEditTarget(null);
    toast.success("Task updated", nextTitle.trim() || editTarget.title);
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
        toast.error("Could not update task", msg);
        return;
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === targetId ? (payload.data as Task) : t))
      );
      router.refresh();
    } catch {
      setTasks(previousTasks);
      toast.error("Network error", "Could not update task.");
    }
  }

  async function handleDeleteTask() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const previousTasks = tasks;

    setDeleteTarget(null);
    toast.success("Task deleted");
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
        toast.error("Could not delete task", msg);
        return;
      }
      router.refresh();
    } catch {
      setTasks(previousTasks);
      toast.error("Network error", "Could not delete task.");
    }
  }

  const isQuotaLocked = Boolean(quotaStatus?.isWorkspaceOverLimit);
  const isProPlan = quotaStatus ? quotaStatus.plan === "pro" : true;

  return (
    <div className="space-y-6">
      {isQuotaLocked && quotaStatus && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="text-foreground">
            <span className="font-semibold">
              Read-only mode (Free plan limits exceeded):
            </span>{" "}
            {quotaStatus.isOverMembers &&
              `${quotaStatus.memberCount} members (limit ${quotaStatus.maxMembers}). `}
            {quotaStatus.isOverProjects &&
              `${quotaStatus.activeProjectCount} active projects (limit ${quotaStatus.maxProjects}). `}
            {quotaStatus.isOverTasks &&
              `${quotaStatus.taskCount} tasks in this project (limit ${quotaStatus.maxTasksPerProject}). `}
            Trim down to your chosen items or upgrade to Pro to unlock editing.
          </p>
          <Link
            href={`/workspace/${tenantId}/settings`}
            className="shrink-0 font-semibold text-primary hover:underline"
          >
            Upgrade in Settings →
          </Link>
        </div>
      )}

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
              disabled={isQuotaLocked}
              className="w-full gap-1.5 sm:w-auto"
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search tasks..."
              className="w-full sm:w-48"
            />
            <Select
              value={priorityFilter}
              onValueChange={(val) => {
                if (val) setPriorityFilter(val as "all" | TaskPriority);
              }}
            >
              <SelectTrigger
                aria-label="Filter by priority"
                className="h-8 w-full text-xs sm:w-36"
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
        <EmptyState
          icon={CheckSquare}
          title={
            tasks.length === 0
              ? "No tasks in this project"
              : "No tasks match this filter"
          }
          description={
            tasks.length === 0
              ? isAdmin
                ? "Click Add Task to create the first task."
                : "No tasks have been created yet."
              : "Try selecting another filter or clearing your search."
          }
        />
      ) : (
        <Card className="gap-0 p-0">
          <div ref={menuContainerRef} className="divide-y divide-border/70">
            {(() => {
              const totalPages = Math.max(
                1,
                Math.ceil(filteredTasks.length / pageSize)
              );
              const safePage = Math.min(page, totalPages);
              const pagedTasks = filteredTasks.slice(
                (safePage - 1) * pageSize,
                safePage * pageSize
              );
              return pagedTasks.map((task, index) => {
                const isPendingSync = task.id.startsWith("optimistic-");
                const canUpdateStatus =
                  tenantStatus === "active" &&
                  !isPendingSync &&
                  (role === "admin" || task.assigned_to === currentUserId);
                const isDone = task.status === "done";
                const isInProgress = task.status === "in_progress";
                const isMenuOpen = openMenuId === task.id;
                const openUpward = index === pagedTasks.length - 1;
              const statusLabel =
                task.status === "todo"
                  ? "To Do"
                  : isInProgress
                    ? "In Progress"
                    : "Done";

              const statusDot = isDone
                ? "bg-emerald-500"
                : task.priority === "high"
                  ? "bg-rose-500"
                  : task.priority === "medium"
                    ? "bg-amber-500"
                    : "bg-zinc-400";

              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-2.5 px-4 py-3 transition-colors hover:bg-muted/25 sm:px-5 sm:py-3.5"
                >
                  <button
                    type="button"
                    onClick={() => setDetailTaskId(task.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left sm:gap-3"
                  >
                    <span
                      title={
                        isDone ? "Completed" : `Priority: ${task.priority}`
                      }
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${statusDot}`}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span
                          className={`truncate text-sm font-medium ${
                            isDone ? "text-muted-foreground line-through" : ""
                          }`}
                        >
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
                          <Badge
                            variant="outline"
                            className="hidden gap-1 sm:inline-flex"
                          >
                            <Calendar className="size-3" />
                            {new Date(task.due_date).toLocaleDateString()}
                          </Badge>
                        )}
                      </div>
                      {task.description && (
                        <p className="hidden line-clamp-2 text-xs text-muted-foreground sm:block">
                          {task.description}
                        </p>
                      )}
                      <p className="truncate text-xs text-muted-foreground">
                        {task.assigned_to
                          ? memberLookup.get(task.assigned_to) ?? "Member"
                          : "Unassigned"}
                        {task.due_date && (
                          <span className="sm:hidden">
                            {" "}
                            · {new Date(task.due_date).toLocaleDateString()}
                          </span>
                        )}
                        {role !== "admin" &&
                          task.assigned_to !== currentUserId &&
                          " · Read-only"}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <Select
                      value={task.status}
                      disabled={!canUpdateStatus}
                      onValueChange={(val) => {
                        if (val) requestStatusChange(task, val as TaskStatus);
                      }}
                    >
                      <SelectTrigger
                        aria-label={`Status for ${task.title}`}
                        className={`h-7 w-[104px] text-[11px] sm:h-8 sm:w-36 sm:text-xs ${
                          isDone
                            ? "border-emerald-600/35 bg-emerald-500/12 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : isInProgress
                              ? "border-primary/35 bg-accent/70 text-accent-foreground"
                              : ""
                        }`}
                      >
                        <SelectValue>{statusLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">To Do</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="done">Done</SelectItem>
                      </SelectContent>
                    </Select>

                    {/* 3-dots action menu (Edit / Delete) */}
                    {isAdmin && !isPendingSync && (
                      <div className="relative">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions for ${task.title}`}
                          aria-expanded={isMenuOpen}
                          onClick={() =>
                            setOpenMenuId(isMenuOpen ? null : task.id)
                          }
                        >
                          <MoreVertical className="size-4 text-muted-foreground" />
                        </Button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            className={`absolute right-0 z-30 w-36 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ${
                              openUpward ? "bottom-full mb-1" : "top-full mt-1"
                            }`}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                openEditModal(task);
                              }}
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:bg-muted/70"
                            >
                              <Pencil className="size-3.5 text-muted-foreground" />
                              Edit task
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteTarget(task);
                              }}
                              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                            >
                              <Trash2 className="size-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
              });
            })()}
          </div>
          <PaginationControls
            currentPage={page}
            totalItems={filteredTasks.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="tasks"
          />
        </Card>
      )}

      <ModalDialog
        open={Boolean(detailTask)}
        title={detailTask?.title ?? "Task Details"}
        description={
          detailTask
            ? `${project.name} · Created ${new Date(
                detailTask.created_at
              ).toLocaleDateString()}`
            : undefined
        }
        onClose={() => setDetailTaskId(null)}
      >
        {detailTask &&
          (() => {
            const isPending = detailTask.id.startsWith("optimistic-");
            const canChangeStatus =
              tenantStatus === "active" &&
              !isPending &&
              (role === "admin" || detailTask.assigned_to === currentUserId);
            const isDone = detailTask.status === "done";
            const isInProgress = detailTask.status === "in_progress";
            const currentLabel =
              detailTask.status === "todo"
                ? "To Do"
                : isInProgress
                  ? "In Progress"
                  : "Done";

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      detailTask.priority === "high"
                        ? "destructive"
                        : detailTask.priority === "medium"
                          ? "warning"
                          : "outline"
                    }
                  >
                    Priority: {detailTask.priority}
                  </Badge>
                  {detailTask.due_date && (
                    <Badge variant="outline" className="gap-1">
                      <Calendar className="size-3" />
                      Due {new Date(detailTask.due_date).toLocaleDateString()}
                    </Badge>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Description
                  </p>
                  <p className="rounded-lg border border-border/70 bg-muted/25 p-3 text-sm leading-relaxed text-foreground">
                    {detailTask.description?.trim() ||
                      "No description provided."}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Assignee
                    </p>
                    <p className="text-sm font-medium">
                      {detailTask.assigned_to
                        ? memberLookup.get(detailTask.assigned_to) ?? "Member"
                        : "Unassigned"}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="detail-task-status">Status</Label>
                    <Select
                      value={detailTask.status}
                      disabled={!canChangeStatus}
                      onValueChange={(val) => {
                        if (val) {
                          requestStatusChange(detailTask, val as TaskStatus);
                        }
                      }}
                    >
                      <SelectTrigger
                        id="detail-task-status"
                        className={
                          isDone
                            ? "border-emerald-600/35 bg-emerald-500/12 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : isInProgress
                              ? "border-primary/35 bg-accent/70 text-accent-foreground"
                              : undefined
                        }
                      >
                        <SelectValue>{currentLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todo">To Do</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="done">Done</SelectItem>
                      </SelectContent>
                    </Select>
                    {!canChangeStatus && (
                      <p className="text-[11px] text-muted-foreground">
                        {tenantStatus === "suspended"
                          ? "Workspace suspended (read-only)."
                          : "Only the assignee or an admin can update status."}
                      </p>
                    )}
                  </div>
                </div>

                {isDone && (
                  <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.05] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                        Completion Details
                      </span>
                      {detailTask.completed_at && (
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(detailTask.completed_at).toLocaleString()}
                          {detailTask.completed_by
                            ? ` · ${
                                memberLookup.get(detailTask.completed_by) ??
                                "Member"
                              }`
                            : ""}
                        </span>
                      )}
                    </div>
                    {detailTask.completion_note ? (
                      <p className="text-xs leading-relaxed text-foreground">
                        {detailTask.completion_note}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        No completion note provided.
                      </p>
                    )}
                    {detailTask.proof_url && (
                      <a
                        href={detailTask.proof_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="size-3" />
                        View Completion Proof
                      </a>
                    )}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-2 border-t border-border/70 pt-3 sm:flex-row sm:justify-end">
                  {isAdmin && !isPending && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const target = detailTask;
                        setDetailTaskId(null);
                        openEditModal(target);
                      }}
                      className="gap-1.5"
                    >
                      <Pencil className="size-3.5" />
                      Edit Task
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={() => setDetailTaskId(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            );
          })()}
      </ModalDialog>

      <ModalDialog
        open={Boolean(completeTarget)}
        title="Complete Task"
        description={
          completeTarget
            ? `Add an optional completion note or proof link for "${completeTarget.title}".`
            : undefined
        }
        onClose={() => setCompleteTarget(null)}
      >
        <form onSubmit={handleConfirmComplete} className="space-y-4">
          {!isProPlan && (
            <div className="rounded-lg border border-border/80 bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
              Deliverable completion notes &amp; proof links are a{" "}
              <span className="font-semibold text-foreground">Pro</span>{" "}
              feature. You can still mark this task Done now.
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="complete-note">Completion Note</Label>
            <Textarea
              id="complete-note"
              value={completionNote}
              onChange={(e) => setCompletionNote(e.target.value)}
              placeholder={
                isProPlan
                  ? "Summary of what was completed or verified..."
                  : "Available on Pro plan"
              }
              rows={3}
              maxLength={2000}
              disabled={!isProPlan}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="complete-proof-url">Proof URL (optional)</Label>
            <Input
              id="complete-proof-url"
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder={
                isProPlan
                  ? "https://github.com/... or https://..."
                  : "Available on Pro plan"
              }
              disabled={!isProPlan}
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCompleteTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" className="gap-1.5">
              <CheckCircle2 className="size-3.5" />
              Mark as Done
            </Button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete task"
        description={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete task"
        onConfirm={handleDeleteTask}
        onCancel={() => setDeleteTarget(null)}
      />

      <ModalDialog
        open={isAdmin && showCreate}
        title="New Task"
        maxWidth="lg"
        onClose={() => setShowCreate(false)}
      >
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
      </ModalDialog>

      <ModalDialog
        open={Boolean(editTarget)}
        title="Edit Task"
        onClose={() => setEditTarget(null)}
      >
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
      </ModalDialog>
    </div>
  );
}
