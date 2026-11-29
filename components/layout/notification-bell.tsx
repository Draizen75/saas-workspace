"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AppNotification } from "@/types/database";

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export function NotificationBell({
  tenantId,
  userId,
}: {
  tenantId: string;
  userId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const res = await fetch(`/api/tenants/${tenantId}/notifications`);
        if (!res.ok || !active) return;
        const payload = await res.json();
        if (active && Array.isArray(payload.data)) {
          setNotifications(payload.data as AppNotification[]);
        }
      } catch {
        // Ignore transient network errors
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [tenantId]);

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
        .channel(`user-notifications:${userId}:${tenantId}`)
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
              return [incoming, ...prev].slice(0, 30);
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

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: now }))
    );

    try {
      await fetch(`/api/tenants/${tenantId}/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      // Best-effort mark read
    }
  }

  async function handleItemClick(item: AppNotification) {
    setOpen(false);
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
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
        className="relative"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-4 h-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-xl border border-border bg-background shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-border/70 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold">Notifications</span>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="tabular-nums">
                  {unreadCount} new
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleMarkAllRead}
                className="gap-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <CheckCheck className="size-3" />
                Mark all read
              </Button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-border/60 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">
                You&apos;re all caught up. Targeted updates will appear here.
              </p>
            ) : (
              notifications.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  variant="ghost"
                  onClick={() => handleItemClick(item)}
                  className={`flex h-auto w-full flex-col items-start gap-0.5 rounded-none px-3.5 py-2.5 text-left font-normal ${
                    !item.read_at ? "bg-accent/40" : ""
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-xs font-medium text-foreground">
                      {!item.read_at && (
                        <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                      )}
                      <span className="truncate">{item.title}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                      {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                  {item.body && (
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">
                      {item.body}
                    </p>
                  )}
                </Button>
              ))
            )}
          </div>

          <div className="border-t border-border/70 bg-muted/20 p-2">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setOpen(false);
                router.push(`/workspace/${tenantId}/notifications`);
              }}
              className="w-full justify-center text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              View all notifications
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
