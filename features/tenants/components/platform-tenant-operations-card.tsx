"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  CheckSquare,
  FolderKanban,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { SearchInput } from "@/components/shared/search-input";
import { formatRelativeTime } from "@/lib/utils/format";
import type { PlatformTenantMemberItem } from "@/features/tenants/lib/platform-data";
import type { Project, Task, TaskPriority, TaskStatus } from "@/types/database";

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

interface PlatformTenantOperationsCardProps {
  projects: Project[];
  tasks: Task[];
  members: PlatformTenantMemberItem[];
  onToggleProjectStatus: (project: Project) => void;
  onRequestDeleteProject: (project: Project) => void;
  onUpdateTask: (
    task: Task,
    updates: { status?: TaskStatus; assigned_to?: string | null }
  ) => void;
  onRequestDeleteTask: (task: Task) => void;
}

export function PlatformTenantOperationsCard({
  projects,
  tasks,
  members,
  onToggleProjectStatus,
  onRequestDeleteProject,
  onUpdateTask,
  onRequestDeleteTask,
}: PlatformTenantOperationsCardProps) {
  const [opsTab, setOpsTab] = useState<"projects" | "tasks">("projects");
  const [projectQuery, setProjectQuery] = useState("");
  const [projectPage, setProjectPage] = useState(1);

  const [taskQuery, setTaskQuery] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState<"all" | TaskStatus>(
    "all"
  );
  const [taskProjectFilter, setTaskProjectFilter] = useState<string>("all");
  const [taskPage, setTaskPage] = useState(1);
  const opsPageSize = 8;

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
      if (taskProjectFilter !== "all" && t.project_id !== taskProjectFilter) {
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

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Workspace Operations</CardTitle>
          <CardDescription className="text-xs">
            Monitor and intervene on organization projects and tasks for support
            or emergencies.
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
                            variant={isProjectActive ? "success" : "secondary"}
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
                          onClick={() => onToggleProjectStatus(project)}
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
                          onClick={() => onRequestDeleteProject(project)}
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
                  className="h-9 w-full text-xs font-medium sm:w-44"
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
                          {proj && <Badge variant="outline">{proj.name}</Badge>}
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
                              onUpdateTask(task, {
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
                            <SelectItem value="in_progress" className="text-xs">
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
                              onUpdateTask(task, {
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
                          onClick={() => onRequestDeleteTask(task)}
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
  );
}
