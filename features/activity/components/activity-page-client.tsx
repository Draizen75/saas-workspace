"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, CheckSquare, FolderKanban } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/shared/stat-card";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { formatRelativeTime } from "@/lib/utils/format";
import {
  actionBadgeLabel,
  actionBadgeVariant,
  actionLabel,
} from "@/features/activity/lib/activity-ui";
import type { ActivityFeedItem } from "@/features/activity/components/recent-activity-card";
import type { ActivityEntityType, ActivityLog } from "@/types/database";

export function ActivityPageClient({
  tenantId,
  initialActivities,
  memberNames,
  isFreeHistoryLimited = false,
}: {
  tenantId: string;
  initialActivities: ActivityFeedItem[];
  memberNames: Record<string, string>;
  isFreeHistoryLimited?: boolean;
}) {
  const [activities, setActivities] =
    useState<ActivityFeedItem[]>(initialActivities);
  const [entityFilter, setEntityFilter] = useState<"all" | ActivityEntityType>(
    "all"
  );
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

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
      {isFreeHistoryLimited && (
        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/35 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">
            Free plan displays the last <span className="font-medium text-foreground">7 days</span> of workspace activity.
          </p>
          <Link
            href={`/workspace/${tenantId}/settings`}
            className="shrink-0 font-semibold text-primary hover:underline"
          >
            Unlock full history with Pro →
          </Link>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Total Events"
          value={activities.length}
          icon={Activity}
          className="col-span-2 sm:col-span-1"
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
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Filter activity..."
        />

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
        <EmptyState
          icon={Activity}
          title="No activity found"
          description="Project and task operations in this workspace will appear here in real time."
        />
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="divide-y divide-border/70">
            {(() => {
              const totalPages = Math.max(
                1,
                Math.ceil(filteredActivities.length / pageSize)
              );
              const safePage = Math.min(page, totalPages);
              return filteredActivities.slice(
                (safePage - 1) * pageSize,
                safePage * pageSize
              );
            })().map((item) => {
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

              const completionNote =
                typeof item.metadata?.completion_note === "string"
                  ? item.metadata.completion_note
                  : null;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
                    <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground sm:mt-0" />
                    <div className="min-w-0">
                      <p className="truncate text-sm">
                        <span className="font-medium">{item.actorName}</span>{" "}
                        <span className="text-muted-foreground">
                          {actionLabel(item.action, item.metadata)}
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
                      {completionNote && (
                        <p className="line-clamp-2 text-xs text-muted-foreground sm:truncate">
                          Note: {completionNote}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
                    <Badge
                      variant={actionBadgeVariant(item.action, item.metadata)}
                    >
                      {actionBadgeLabel(item.action, item.metadata)}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <PaginationControls
            currentPage={page}
            totalItems={filteredActivities.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="events"
          />
        </Card>
      )}
    </div>
  );
}
