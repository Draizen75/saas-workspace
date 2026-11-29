"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, FolderKanban, CheckSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ActivityAction, ActivityLog } from "@/types/database";

export interface ActivityFeedItem extends ActivityLog {
  actorName: string;
}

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
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function RecentActivityCard({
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
        .channel(`tenant-activity:${tenantId}`)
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
              return [{ ...incoming, actorName }, ...prev].slice(0, 12);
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Activity className="size-4" />
            Recent Activity
          </span>
          <div className="flex items-center gap-2.5">
            <Badge variant="outline" className="tabular-nums">
              Live
            </Badge>
            <Link
              href={`/workspace/${tenantId}/activity`}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              View all
            </Link>
          </div>
        </CardTitle>
        <CardDescription>
          Real-time log of project and task operations in this workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No project or task activity recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {activities.map((item) => {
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
                  className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2.5"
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
        )}
      </CardContent>
    </Card>
  );
}
