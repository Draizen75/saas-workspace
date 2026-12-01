"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useToast } from "@/components/shared/toast-provider";
import { formatRelativeTime } from "@/lib/utils/format";
import type { AppNotification } from "@/types/database";

export function NotificationsClient({
  tenantId,
  userId,
  initialNotifications,
}: {
  tenantId: string;
  userId: string;
  initialNotifications: AppNotification[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [notifications, setNotifications] =
    useState<AppNotification[]>(initialNotifications);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const readCount = notifications.length - unreadCount;
  const visibleNotifications =
    filter === "unread"
      ? notifications.filter((n) => !n.read_at)
      : notifications;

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
        .channel(`notifications-page:${userId}:${tenantId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const incoming = payload.new as AppNotification;
            if (incoming.tenant_id !== tenantId) return;
            setNotifications((prev) => {
              if (prev.some((n) => n.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const updated = payload.new as AppNotification;
            setNotifications((prev) =>
              prev.map((n) => (n.id === updated.id ? updated : n))
            );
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
  }, [tenantId, userId]);

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    const now = new Date().toISOString();
    const previous = notifications;
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: now }))
    );

    try {
      const res = await fetch(`/api/tenants/${tenantId}/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (!res.ok) {
        setNotifications(previous);
        toast.error("Could not mark notifications as read");
        return;
      }
      toast.success("All notifications marked as read");
    } catch {
      setNotifications(previous);
      toast.error("Could not mark notifications as read");
    }
  }

  async function handleItemClick(item: AppNotification) {
    if (!item.read_at) {
      const now = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read_at: now } : n))
      );
      void fetch(`/api/tenants/${tenantId}/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: item.id }),
      }).catch(() => {});
    }
    if (item.link) {
      router.push(item.link);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          label="Total"
          value={notifications.length}
          icon={Bell}
          className="col-span-2 sm:col-span-1"
        />
        <StatCard
          label="Unread"
          value={unreadCount}
          icon={Bell}
          iconClassName="text-primary"
        />
        <StatCard
          label="Read"
          value={readCount}
          icon={CheckCheck}
          iconClassName="text-emerald-600 dark:text-emerald-400"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
          >
            All ({notifications.length})
          </Button>
          <Button
            type="button"
            size="xs"
            variant={filter === "unread" ? "default" : "outline"}
            onClick={() => setFilter("unread")}
          >
            Unread ({unreadCount})
          </Button>
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleMarkAllRead}
            className="gap-1.5"
          >
            <CheckCheck className="size-3.5" />
            Mark all read
          </Button>
        )}
      </div>

      {visibleNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={
            filter === "unread"
              ? "No unread notifications"
              : "No notifications yet"
          }
          description="Targeted updates like task assignments and status changes will appear here."
        />
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="divide-y divide-border/70">
            {(() => {
              const totalPages = Math.max(
                1,
                Math.ceil(visibleNotifications.length / pageSize)
              );
              const safePage = Math.min(page, totalPages);
              return visibleNotifications.slice(
                (safePage - 1) * pageSize,
                safePage * pageSize
              );
            })().map((item) => (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                onClick={() => handleItemClick(item)}
                className={`flex h-auto w-full flex-col items-start gap-2 rounded-none px-4 py-3 text-left font-normal sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-3.5 ${
                  !item.read_at ? "bg-accent/35" : ""
                }`}
              >
                <div className="min-w-0 w-full space-y-0.5 sm:w-auto sm:flex-1">
                  <div className="flex items-center gap-2">
                    {!item.read_at && (
                      <span className="size-2 shrink-0 rounded-full bg-primary" />
                    )}
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                  </div>
                  {item.body && (
                    <p className="truncate text-xs text-muted-foreground">
                      {item.body}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={item.read_at ? "outline" : "secondary"}>
                    {item.read_at ? "Read" : "New"}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>
              </Button>
            ))}
          </div>
          <PaginationControls
            currentPage={page}
            totalItems={visibleNotifications.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="notifications"
          />
        </Card>
      )}
    </div>
  );
}
