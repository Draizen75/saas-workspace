"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import {
  CheckCircle2,
  Circle,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface DemoTask {
  id: string;
  title: string;
  done: boolean;
  tag: string;
}

interface DemoChatMsg {
  id: string;
  author: string;
  text: string;
  time: string;
}

interface DemoTenant {
  id: string;
  initials: string;
  name: string;
  slug: string;
  projects: number;
  baseCompletion: number;
  tasks: DemoTask[];
  messages: DemoChatMsg[];
}

const INITIAL_TENANTS: DemoTenant[] = [
  {
    id: "acme",
    initials: "AC",
    name: "Acme Engineering",
    slug: "/acme-eng",
    projects: 12,
    baseCompletion: 84,
    tasks: [
      { id: "a1", title: "RLS isolation tests passing", done: true, tag: "Security" },
      { id: "a2", title: "Realtime #general channel", done: true, tag: "Synced" },
      { id: "a3", title: "Cross-tenant FK audit", done: false, tag: "Review" },
    ],
    messages: [
      { id: "m1", author: "Maya (Admin)", text: "Deployed composite FK migration.", time: "2m ago" },
      { id: "m2", author: "Liam (Dev)", text: "All 9 unit & RLS checks green!", time: "Just now" },
    ],
  },
  {
    id: "northstar",
    initials: "NS",
    name: "Northstar Ops",
    slug: "/northstar",
    projects: 7,
    baseCompletion: 92,
    tasks: [
      { id: "n1", title: "Q4 vendor onboarding flow", done: true, tag: "Ops" },
      { id: "n2", title: "SOC2 evidence export", done: true, tag: "Audit" },
      { id: "n3", title: "Member invite RBAC check", done: false, tag: "Pending" },
    ],
    messages: [
      { id: "m3", author: "Elena (Admin)", text: "Zero cross-tenant queries verified.", time: "5m ago" },
      { id: "m4", author: "Noah (Ops)", text: "Ready for Monday rollout.", time: "1m ago" },
    ],
  },
  {
    id: "vanguard",
    initials: "VL",
    name: "Vanguard Labs",
    slug: "/vanguard",
    projects: 19,
    baseCompletion: 78,
    tasks: [
      { id: "v1", title: "Optimistic task mutations", done: true, tag: "UI" },
      { id: "v2", title: "Next.js 16 proxy refresh", done: false, tag: "Auth" },
      { id: "v3", title: "Webhook signature guard", done: false, tag: "API" },
    ],
    messages: [
      { id: "m5", author: "Aria (Lead)", text: "Latency dropped to 18ms p95.", time: "4m ago" },
      { id: "m6", author: "Kai (Eng)", text: "Testing optimistic rollback now.", time: "Now" },
    ],
  },
];

function useAnimatedNumber(target: number, durationMs = 420) {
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
  const [activeTab, setActiveTab] = useState<"tasks" | "chat">("tasks");
  const [draft, setDraft] = useState("");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  const activeTenant = useMemo(
    () => tenants.find((t) => t.id === activeId) ?? tenants[0],
    [tenants, activeId]
  );

  const completionPct = useMemo(() => {
    const total = activeTenant.tasks.length;
    const done = activeTenant.tasks.filter((t) => t.done).length;
    const ratio = total > 0 ? Math.round((done / total) * 100) : 0;
    // Blend base completion with live interactive task toggles
    return Math.min(100, Math.max(0, Math.round(activeTenant.baseCompletion * 0.5 + ratio * 0.5)));
  }, [activeTenant]);

  const animatedProjects = useAnimatedNumber(activeTenant.projects);
  const animatedCompletion = useAnimatedNumber(completionPct);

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
                  author: "You (Preview)",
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
      {/* Ambient glow behind card */}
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
        {/* Interactive cursor spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: tilt.hovering ? 1 : 0,
            background: `radial-gradient(420px circle at ${tilt.gx}% ${tilt.gy}%, color-mix(in oklch, var(--primary) 12%, transparent), transparent 65%)`,
          }}
        />

        {/* Tenant Switcher Bar */}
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
            Live Sync
          </Badge>
        </div>

        {/* Workspace Header */}
        <div className="relative flex items-center justify-between border-b border-border/60 px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-tight">
              {activeTenant.name}
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              {activeTenant.slug} · RLS Tenant Isolated
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-foreground">
            <ShieldCheck className="size-3" />
            Scoped
          </span>
        </div>

        <CardContent className="relative space-y-3.5 p-4">
          {/* Animated KPI Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-border/70 bg-muted/20 p-3 transition-colors hover:border-primary/40">
              <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Active Projects
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {animatedProjects}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/20 p-3 transition-colors hover:border-primary/40">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Completion
                </p>
                <span className="text-[10px] font-medium text-primary tabular-nums">
                  {animatedCompletion}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
                  style={{ width: `${animatedCompletion}%` }}
                />
              </div>
            </div>
          </div>

          {/* Interactive Mode Tabs: Tasks vs #general Chat */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-border/70 bg-muted/30 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab("tasks")}
                className={cn(
                  "rounded px-2.5 py-1 font-medium transition-colors",
                  activeTab === "tasks"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Optimistic Tasks
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors",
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
              Interactive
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
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500 transition-transform duration-200 scale-100" />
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
                    variant={task.done ? "success" : "secondary"}
                    className="shrink-0 text-[10px]"
                  >
                    {task.done ? "Done" : task.tag}
                  </Badge>
                </button>
              ))}
              <p className="px-2 pt-1 text-[10px] text-muted-foreground">
                Tip: Click any task above to test optimistic state updates.
              </p>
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
                      <span className="font-semibold text-[11px]">{msg.author}</span>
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
