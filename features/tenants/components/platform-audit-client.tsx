"use client";

import { useMemo, useState } from "react";
import { History, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SearchInput } from "@/components/shared/search-input";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { formatRelativeTime } from "@/lib/utils/format";
import type { PlatformAuditLogItem } from "@/features/tenants/lib/platform-data";

type TargetFilter =
  | "all"
  | "tenant"
  | "membership"
  | "user"
  | "project"
  | "task"
  | "billing";

function getActionVariant(
  action: string
): "destructive" | "success" | "warning" | "secondary" {
  if (action.includes("deleted") || action.includes("removed")) {
    return "destructive";
  }
  if (
    action.includes("suspended") ||
    action.includes("revoked") ||
    action.includes("archived")
  ) {
    return "warning";
  }
  if (
    action.includes("activated") ||
    action.includes("granted") ||
    action.includes("added") ||
    action.includes("restored")
  ) {
    return "success";
  }
  return "secondary";
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PlatformAuditClient({
  initialLogs,
}: {
  initialLogs: PlatformAuditLogItem[];
}) {
  const [query, setQuery] = useState("");
  const [targetFilter, setTargetFilter] = useState<TargetFilter>("all");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialLogs.filter((log) => {
        if (targetFilter === "billing") {
          if (
            log.target_type !== "payment_request" &&
            log.target_type !== "billing_settings"
          ) {
            return false;
          }
        } else if (targetFilter !== "all" && log.target_type !== targetFilter) {
          return false;
        }
        if (!q) return true;
        return (
          log.action.toLowerCase().includes(q) ||
          log.actor_email.toLowerCase().includes(q) ||
          log.target_label.toLowerCase().includes(q) ||
          (log.target_id ?? "").toLowerCase().includes(q)
        );
      });
  }, [initialLogs, query, targetFilter]);

  const hasActiveFilters = query.trim().length > 0 || targetFilter !== "all";
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedLogs = filteredLogs.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function resetFilters() {
    setQuery("");
    setTargetFilter("all");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">
          Platform Audit Log
        </h1>
        <p className="text-sm text-muted-foreground">
          Immutable trail of Super Admin interventions across tenants, users,
          memberships, projects, and tasks.
        </p>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <div className="space-y-3 border-b border-border/70 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Recorded Events
              </span>
              <Badge variant="secondary" className="tabular-nums">
                {hasActiveFilters
                  ? `${filteredLogs.length} of ${initialLogs.length}`
                  : initialLogs.length}
              </Badge>
            </div>
            {hasActiveFilters && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={resetFilters}
                className="gap-1 self-start text-muted-foreground sm:self-auto"
              >
                <RotateCcw className="size-3" />
                Reset
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-xs">
              <SearchInput
                value={query}
                onChange={(val) => {
                  setQuery(val);
                  setPage(1);
                }}
                placeholder="Search action, actor, or target..."
                className="w-full"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute top-2.5 right-2.5 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "tenant", label: "Tenants" },
                  { id: "membership", label: "Memberships" },
                  { id: "user", label: "Users" },
                  { id: "project", label: "Projects" },
                  { id: "task", label: "Tasks" },
                  { id: "billing", label: "Billing" },
                ] as const
              ).map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="xs"
                  variant={targetFilter === item.id ? "default" : "outline"}
                  onClick={() => {
                    setTargetFilter(item.id);
                    setPage(1);
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-border/70">
          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <History className="size-5" />
              </div>
              <p className="text-sm font-medium">
                {initialLogs.length === 0
                  ? "No audit events recorded yet"
                  : "No audit events match your filters"}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {initialLogs.length === 0
                  ? "Super Admin actions on tenants, members, users, projects, and tasks will appear here."
                  : "Try adjusting your search query or target filter."}
              </p>
              {hasActiveFilters && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={resetFilters}
                  className="mt-1"
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            paginatedLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={getActionVariant(log.action)}>
                      {log.action}
                    </Badge>
                    <Badge variant="outline">{log.target_type}</Badge>
                    {log.target_label && (
                      <span className="truncate text-sm font-medium">
                        {log.target_label}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    By {log.actor_email || log.actor_id || "super_admin"}
                    {log.target_id ? ` · Target: ${log.target_id}` : ""}
                  </p>
                </div>

                <div className="shrink-0 text-xs text-muted-foreground tabular-nums sm:text-right">
                  <p>{formatRelativeTime(log.created_at)}</p>
                  <p className="text-[11px] opacity-80">
                    {formatDateTime(log.created_at)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        <PaginationControls
          currentPage={safePage}
          totalItems={filteredLogs.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="events"
        />
      </Card>
    </div>
  );
}
