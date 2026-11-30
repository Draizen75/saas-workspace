"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CreditCard, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils/format";
import type { PlatformPaymentRequestItem } from "@/features/tenants/components/platform-billing-client";

export function PlatformNotificationBell({
  onPendingCountChange,
}: {
  onPendingCountChange?: (count: number) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<
    PlatformPaymentRequestItem[]
  >([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPending() {
      try {
        const res = await fetch("/api/platform/billing");
        if (!res.ok || !active) return;
        const payload = await res.json();
        if (!active || !Array.isArray(payload.data)) return;
        const pending = (payload.data as PlatformPaymentRequestItem[]).filter(
          (r) => r.status === "pending"
        );
        setPendingRequests(pending);
        onPendingCountChange?.(pending.length);
      } catch {
        // Ignore transient network errors
      }
    }

    void loadPending();

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function connectRealtime() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (!active) return;

      channel = supabase
        .channel("platform-billing-notifications")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "payment_requests",
          },
          () => {
            void loadPending();
          }
        )
        .subscribe();
    }

    void connectRealtime();

    return () => {
      active = false;
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [onPendingCountChange]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const count = pendingRequests.length;

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={
          count > 0
            ? `Platform notifications (${count} pending payment reviews)`
            : "Platform notifications"
        }
        onClick={() => setOpen((prev) => !prev)}
        className="relative"
      >
        <Bell className="size-4" />
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold leading-none text-white tabular-nums">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Button>

      {open && (
        <div className="fixed inset-x-3 top-14 z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-88">
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-tight">
                Platform Alerts
              </span>
              {count > 0 && (
                <Badge variant="secondary" className="text-[10px] tabular-nums">
                  {count} pending
                </Badge>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/platform/billing");
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              Billing queue
              <ArrowRight className="size-3" />
            </button>
          </div>

          <div className="max-h-72 divide-y divide-border/70 overflow-y-auto">
            {count === 0 ? (
              <div className="px-4 py-8 text-center">
                <CreditCard className="mx-auto mb-1.5 size-5 text-muted-foreground" />
                <p className="text-xs font-medium text-foreground">
                  All caught up
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  No pending Pro subscription payments to review.
                </p>
              </div>
            ) : (
              pendingRequests.slice(0, 8).map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push("/platform/billing");
                  }}
                  className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-muted/50"
                >
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-500" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate text-xs font-medium text-foreground">
                      {req.tenant?.name ?? "Organization"} requested Pro (
                      {req.amount_label})
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Ref: <span className="font-mono">{req.reference_number}</span>{" "}
                      · {formatRelativeTime(req.created_at)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
