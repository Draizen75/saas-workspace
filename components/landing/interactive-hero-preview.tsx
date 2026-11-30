"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import {
  Activity,
  CheckCircle2,
  Circle,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface DemoTask {
  id: string;
  title: string;
  done: boolean;
  priority: "high" | "medium" | "low";
}

interface DemoChatMsg {
  id: string;
  author: string;
  text: string;
  time: string;
}

interface DemoActivity {
  id: string;
  action: string;
  detail: string;
  time: string;
}

interface DemoTenant {
  id: string;
  initials: string;
  name: string;
  slug: string;
  role: "admin" | "member";
  projects: number;
  baseOpen: number;
  baseCompleted: number;
  members: number;
  tasks: DemoTask[];
  activities: DemoActivity[];
  messages: DemoChatMsg[];
}

const INITIAL_TENANTS: DemoTenant[] = [
  {
    id: "acme",
    initials: "AC",
    name: "Acme Engineering",
    slug: "/acme-eng",
    role: "admin",
    projects: 4,
    baseOpen: 3,
    baseCompleted: 9,
    members: 6,
    tasks: [
      { id: "a1", title: "Verify RLS isolation tests", done: true, priority: "high" },
      { id: "a2", title: "Ship #general Realtime sync", done: true, priority: "medium" },
      { id: "a3", title: "Audit composite FK indexes", done: false, priority: "high" },
    ],
    activities: [
      { id: "act1", action: "Task completed", detail: "Verify RLS isolation tests", time: "2m ago" },
      { id: "act2", action: "Member joined", detail: "Leo (member)", time: "14m ago" },
      { id: "act3", action: "Project created", detail: "Core Platform v2", time: "1h ago" },
    ],
    messages: [
      { id: "m1", author: "Draizen (admin)", text: "Deployed composite FK migration.", time: "2m ago" },
      { id: "m2", author: "Leo (member)", text: "All task status updates syncing live!", time: "Just now" },
    ],
  },
  {
    id: "northstar",
    initials: "NS",
    name: "Northstar Ops",
    slug: "/northstar",
    role: "member",
    projects: 3,
    baseOpen: 2,
    baseCompleted: 11,
    members: 4,
    tasks: [
      { id: "n1", title: "Q4 vendor onboarding checklist", done: true, priority: "medium" },
      { id: "n2", title: "Review RBAC role permissions", done: true, priority: "high" },
      { id: "n3", title: "Prepare weekly ops summary", done: false, priority: "low" },
    ],
    activities: [
      { id: "act4", action: "Task updated", detail: "Review RBAC role permissions", time: "6m ago" },
      { id: "act5", action: "Project updated", detail: "Vendor Onboarding", time: "35m ago" },
      { id: "act6", action: "Message posted", detail: "#general channel", time: "1h ago" },
    ],
    messages: [
      { id: "m3", author: "Elena (admin)", text: "Zero cross-tenant queries verified.", time: "5m ago" },
      { id: "m4", author: "Noah (member)", text: "Ready for Monday rollout.", time: "1m ago" },
    ],
  },
  {
    id: "vanguard",
    initials: "VL",
    name: "Vanguard Labs",
    slug: "/vanguard",
    role: "admin",
    projects: 7,
    baseOpen: 5,
    baseCompleted: 14,
    members: 9,
    tasks: [
      { id: "v1", title: "Optimistic task mutations", done: true, priority: "high" },
      { id: "v2", title: "Next.js 16 proxy claims check", done: false, priority: "high" },
      { id: "v3", title: "Mobile drawer responsive QA", done: false, priority: "medium" },
    ],
    activities: [
      { id: "act7", action: "Task completed", detail: "Optimistic task mutations", time: "4m ago" },
      { id: "act8", action: "Role updated", detail: "Kai → admin", time: "22m ago" },
      { id: "act9", action: "Project created", detail: "API Gateway", time: "2h ago" },
    ],
    messages: [
      { id: "m5", author: "Aria (admin)", text: "Auth latency dropped significantly.", time: "4m ago" },
      { id: "m6", author: "Kai (admin)", text: "Testing optimistic rollback now.", time: "Now" },
    ],
  },
];

function useAnimatedNumber(target: number, durationMs = 360) {
  const [display, setDisplay] = useState(target);
  const previousRef = useRef(target);

  useEffect(() => {
    const startValue = previousRef.current;
    if (startValue === target) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      previousRef.current = target;
      const frame = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(frame);
    }

    let frame = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + (target - startValue) * eased);
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        previousRef.current = target;
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return display;
}

export function InteractiveHeroPreview() {
  const [tenants, setTenants] = useState<DemoTenant[]>(INITIAL_TENANTS);
  const [activeId, setActiveId] = useState<string>("acme");
  const [activeTab, setActiveTab] = useState<"tasks" | "activity" | "chat">("tasks");
  const [draft, setDraft] = useState("");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  const activeTenant = useMemo(
    () => tenants.find((t) => t.id === activeId) ?? tenants[0],
    [tenants, activeId]
  );

  const taskStats = useMemo(() => {
    const done = activeTenant.tasks.filter((t) => t.done).length;
    const open = activeTenant.tasks.length - done;
    return {
      open: activeTenant.baseOpen + open,
      completed: activeTenant.baseCompleted + done,
    };
  }, [activeTenant]);

  const animatedProjects = useAnimatedNumber(activeTenant.projects);
  const animatedOpen = useAnimatedNumber(taskStats.open);
  const animatedCompleted = useAnimatedNumber(taskStats.completed);
  const animatedMembers = useAnimatedNumber(activeTenant.members);

  function toggleTask(taskId: string) {
    setTenants((prev) =>
      prev.map((tenant) =>
        tenant.id !== activeId
          ? tenant
          : {
              ...tenant,
              tasks: tenant.tasks.map((t) =>
                t.id === taskId ? { ...t, done: !t.done } : t
              ),
            }
      )
    );
  }

  function handleSendDemoMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setTenants((prev) =>
      prev.map((tenant) =>
        tenant.id !== activeId
          ? tenant
          : {
              ...tenant,
              messages: [
                ...tenant.messages.slice(-2),
                {
                  id: `msg-${Date.now()}`,
                  author: `You (${tenant.role})`,
                  text: trimmed,
                  time: "Just now",
                },
              ],
            }
      )
    );
    setDraft("");
  }

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (
      typeof window !== "undefined" &&
      (window.innerWidth < 1024 ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 5,
      ry: (x - 0.5) * 6,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
      hovering: true,
    });
  }

  function handleMouseLeave() {
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, hovering: false }));
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative"
      style={{ perspective: "1200px" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-3xl bg-primary/15 opacity-60 blur-2xl transition-opacity duration-500"
      />

      <Card
        className="relative overflow-hidden border-border/80 bg-background/95 p-0 shadow-2xl transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: tilt.hovering ? 1 : 0,
            background: `radial-gradient(420px circle at ${tilt.gx}% ${tilt.gy}%, color-mix(in oklch, var(--primary) 12%, transparent), transparent 65%)`,
          }}
        />

        {/* Organization Switcher Bar */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-1 rounded-lg bg-muted/70 p-0.5">
            {tenants.map((t) => {
              const selected = t.id === activeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-all",
                    selected
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded text-[9px] font-bold",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted-foreground/20 text-foreground"
                    )}
                  >
                    {t.initials}
                  </span>
                  <span className="hidden sm:inline">{t.name.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>

          <Badge variant="success" className="gap-1 text-[10px]">
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Realtime
          </Badge>
        </div>

        {/* Workspace Header (mirrors WorkspaceShell) */}
        <div className="relative flex items-center justify-between border-b border-border/60 px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-tight">
              {activeTenant.name}
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              {activeTenant.slug} · Scoped Workspace
            </p>
          </div>
          <Badge
            variant={activeTenant.role === "admin" ? "default" : "secondary"}
            className="shrink-0 text-[10px]"
          >
            {activeTenant.role}
          </Badge>
        </div>

        <CardContent className="relative space-y-3.5 p-4">
          {/* 4-KPI Grid matching Workspace Overview */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2.5">
              <p className="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                Projects
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {animatedProjects}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2.5">
              <p className="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                Open Tasks
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {animatedOpen}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2.5">
              <p className="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                Completed
              </p>
              <p className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {animatedCompleted}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/20 p-2.5">
              <p className="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
                Members
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {animatedMembers}
              </p>
            </div>
          </div>

          {/* Interactive Tabs matching Workspace modules */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-border/70 bg-muted/30 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab("tasks")}
                className={cn(
                  "rounded px-2 py-1 font-medium transition-colors",
                  activeTab === "tasks"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                My Tasks
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("activity")}
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition-colors",
                  activeTab === "activity"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Activity className="size-3" />
                Activity
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition-colors",
                  activeTab === "chat"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <MessageSquare className="size-3" />
                #general
              </button>
            </div>

            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Sparkles className="size-3 text-primary" />
              Live Preview
            </span>
          </div>

          {activeTab === "tasks" ? (
            <div className="space-y-1.5 rounded-lg border border-border/70 p-2.5">
              {activeTenant.tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted/60"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {task.done ? (
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                    ) : (
                      <Circle className="size-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span
                      className={cn(
                        "truncate font-medium transition-all",
                        task.done && "text-muted-foreground line-through"
                      )}
                    >
                      {task.title}
                    </span>
                  </span>
                  <Badge
                    variant={
                      task.done
                        ? "success"
                        : task.priority === "high"
                          ? "destructive"
                          : "secondary"
                    }
                    className="shrink-0 text-[10px]"
                  >
                    {task.done ? "Done" : task.priority}
                  </Badge>
                </button>
              ))}
              <p className="px-2 pt-1 text-[10px] text-muted-foreground">
                Click any task to test optimistic updates on Open / Completed KPIs.
              </p>
            </div>
          ) : activeTab === "activity" ? (
            <div className="space-y-1.5 rounded-lg border border-border/70 p-2.5">
              {activeTenant.activities.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.action}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {item.time}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5 rounded-lg border border-border/70 p-2.5">
              <div className="max-h-32 space-y-2 overflow-y-auto pr-1">
                {activeTenant.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-md bg-muted/40 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold">
                        {msg.author}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {msg.time}
                      </span>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">{msg.text}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendDemoMessage} className="flex gap-1.5">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${activeTenant.slug} #general...`}
                  className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-xs outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-[11px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Send className="size-3" />
                </button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
