"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, CheckSquare, FolderKanban, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/shared/stat-card";
import type { ActivityFeedItem } from "@/features/activity/components/recent-activity-card";
import type { ActivityAction, ActivityEntityType, ActivityLog } from "@/types/database";

function actionLabel(action: ActivityAction): string {
  switch (action) {
    case "created":
      return "created";
    case "status_changed":
      return "updated status on";
    case "deleted":
      return "deleted";
    default:
      return "updated";
  }
}

function actionBadgeVariant(
  action: ActivityAction
): "success" | "destructive" | "warning" | "secondary" {
  switch (action) {
    case "created":
      return "success";
    case "deleted":
      return "destructive";
    case "status_changed":
      return "warning";
    default:
      return "secondary";
  }
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function ActivityPageClient({
  tenantId,
  initialActivities,
  memberNames,
}: {
  tenantId: string;
  initialActivities: ActivityFeedItem[];
  memberNames: Record<string, string>;
}) {
  const [activities, setActivities] =
    useState<ActivityFeedItem[]>(initialActivities);
  const [entityFilter, setEntityFilter] = useState<"all" | ActivityEntityType>(
    "all"
  );
  const [query, setQuery] = useState("");

  const projectEvents = activities.filter(
    (a) => a.entity_type === "project"
  ).length;
  const taskEvents = activities.filter((a) => a.entity_type === "task").length;

  const filteredActivities = activities.filter((a) => {
    if (entityFilter !== "all" && a.entity_type !== entityFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      a.actorName.toLowerCase().includes(q) ||
      a.entity_title.toLowerCase().includes(q) ||
      a.action.toLowerCase().includes(q)
    );
  });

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
        .channel(`tenant-activity-all:${tenantId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "activity_logs",
            filter: `tenant_id=eq.${tenantId}`,
          },
          (payload) => {
            const incoming = payload.new as ActivityLog;
            setActivities((prev) => {
              if (prev.some((a) => a.id === incoming.id)) return prev;
              const actorName = incoming.actor_id
                ? memberNames[incoming.actor_id] ??
                  incoming.actor_id.slice(0, 8)
                : "System";
              return [{ ...incoming, actorName }, ...prev].slice(0, 100);
            });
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
  }, [tenantId, memberNames]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Total Events"
          value={activities.length}
          icon={Activity}
        />
        <StatCard
          label="Project Events"
          value={projectEvents}
          icon={FolderKanban}
          iconClassName="text-primary"
        />
        <StatCard
          label="Task Events"
          value={taskEvents}
          icon={CheckSquare}
          iconClassName="text-emerald-600 dark:text-emerald-400"
        />
      </div>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Filter activity..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { key: "all", label: "All" },
              { key: "project", label: "Projects" },
              { key: "task", label: "Tasks" },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              size="xs"
              variant={entityFilter === tab.key ? "default" : "outline"}
              onClick={() => setEntityFilter(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {filteredActivities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <div className="mx-auto flex size-10 items-center justify-center rounded-xl border bg-muted/40">
              <Activity className="size-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">No activity found</p>
            <p className="text-xs text-muted-foreground">
              Project and task operations in this workspace will appear here in real time.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="divide-y divide-border/70">
            {filteredActivities.map((item) => {
              const Icon =
                item.entity_type === "project" ? FolderKanban : CheckSquare;
              const projectId =
                item.entity_type === "project"
                  ? item.entity_id
                  : typeof item.metadata?.project_id === "string"
                    ? item.metadata.project_id
                    : null;
              const href =
                item.action !== "deleted" && projectId
                  ? `/workspace/${tenantId}/projects/${projectId}`
                  : null;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <p className="truncate text-sm">
                      <span className="font-medium">{item.actorName}</span>{" "}
                      <span className="text-muted-foreground">
                        {actionLabel(item.action)}
                      </span>{" "}
                      {href ? (
                        <Link
                          href={href}
                          className="font-medium hover:underline"
                        >
                          {item.entity_title || item.entity_type}
                        </Link>
                      ) : (
                        <span className="font-medium">
                          {item.entity_title || item.entity_type}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
                    <Badge variant={actionBadgeVariant(item.action)}>
                      {item.action.replace("_", " ")}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
